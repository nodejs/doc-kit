import { spawn } from 'node:child_process';
import { once } from 'node:events';
import {
  appendFile,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

import { expect, test } from '@playwright/test';

const CLI = join(import.meta.dirname, '../packages/cli/bin/cli.mjs');

const CONFIG = `export default {
  target: ['html', 'html-all', 'orama-db'],
  global: { input: ['docs/*.{md,mdx}'], project: 'Site', version: '1.0.0' },
  html: {
    stylesheets: ['theme.css'],
    pathsToCopy: ['public', { public: '.' }],
    imports: { '#theme/Footer': './Footer.jsx' },
  },
};
`;

const createFooter = text => `export default () => <footer>${text}</footer>;\n`;

// The tests edit the same site, served by one process
test.describe.configure({ mode: 'serial' });

test.describe('doc-kit dev', () => {
  let root;
  let child;
  let url;

  /** Writes a file of the site. */
  const write = (file, content) => writeFile(join(root, file), content);

  /** Opens a page, and waits until it listens for updates. */
  const open = (page, path) =>
    Promise.all([
      page.waitForResponse('**/__events'),
      page.goto(`${url}${path}`),
    ]);

  test.beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'doc-kit-dev-e2e-'));

    await mkdir(join(root, 'docs'));
    await mkdir(join(root, 'public'));

    await write('package.json', '{ "name": "site" }');
    await write('doc-kit.config.mjs', CONFIG);
    await write('theme.css', 'h1 { color: rgb(1, 2, 3); }');
    await write('Footer.jsx', createFooter('Old footer'));
    await write('public/file.txt', 'A static file');
    await write('docs/fs.mdx', '# File system\n\n<Broken\n');
    await write('docs/path.md', '# Path\n\nWorks with paths.\n');

    child = spawn(process.execPath, [CLI, 'dev', '--port', '0'], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'inherit'],
    });

    for await (const line of createInterface({ input: child.stdout })) {
      [url] = /http:\/\/\S+(?=\/ )/.exec(line) ?? [];

      if (url) {
        break;
      }
    }

    // Unread output would block the process once the pipe is full
    child.stdout.resume();
  });

  test.afterAll(async () => {
    child.kill();

    await once(child, 'exit');
    await rm(root, { recursive: true, force: true });
  });

  test('starts with a broken file, and recovers once it is fixed', async ({
    page,
  }) => {
    await open(page, '/fs.html');
    await expect(page.getByText('Could not parse "docs/fs.mdx"')).toBeVisible();

    await write('docs/fs.mdx', '# File system\n\nReads files.\n');
    await expect(page.locator('h1')).toHaveText('File system');
  });

  test('serves the site, with working islands, without writing it', async ({
    page,
    request,
  }) => {
    const errors = [];

    page.on('pageerror', error => errors.push(error));
    page.on(
      'console',
      message => message.type() === 'error' && errors.push(message.text())
    );

    await open(page, '/fs.html');

    await expect(page.locator('h1')).toHaveText('File system');
    await expect(page.locator('h1')).toHaveCSS('color', 'rgb(1, 2, 3)');

    await page.getByRole('button', { name: 'Select theme' }).click();
    await page.getByRole('menuitem', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Its index is another target's
    await expect(page.getByRole('button', { name: /search/i })).toHaveCount(0);

    expect(errors).toEqual([]);

    for (const path of ['public/file.txt', 'file.txt']) {
      const file = await request.get(`${url}/${path}`);
      expect(await file.text()).toBe('A static file');
    }

    // Neither a page nor a valid path may end the server
    await request.get(`${url}//`);
    await request.get(`${url}/%`);

    const missing = await request.get(`${url}/missing`);
    expect(missing.status()).toBe(404);

    await open(page, '/missing/page');
    await page.locator('aside').getByRole('link', { name: 'Path' }).click();
    await expect(page.locator('h1')).toHaveText('Path');

    expect(await readdir(root)).not.toContain('out');
  });

  test('updates the open page, and the pages made of it, when its source changes', async ({
    page,
  }) => {
    await open(page, '/fs');
    await appendFile(join(root, 'docs/fs.mdx'), '\nWatches them, too.\n');

    await expect(page.getByText('Watches them, too.')).toBeVisible();

    await open(page, '/all.html');
    await expect(page.getByText('Watches them, too.')).toBeVisible();
  });

  test('updates the sidebar of the other pages when one is added or removed', async ({
    page,
  }) => {
    const link = page.locator('aside').getByRole('link', { name: 'Zlib' });

    await open(page, '/path.html');
    await expect(page.locator('h1')).toHaveText('Path');

    await write('docs/zlib.md', '# Zlib\n\nCompresses.\n');
    await expect(link).toBeVisible();

    await rm(join(root, 'docs/zlib.md'));
    await expect(link).toHaveCount(0);
  });

  test('applies a stylesheet', async ({ page }) => {
    await open(page, '/fs.html');
    await expect(page.locator('h1')).toHaveCSS('color', 'rgb(1, 2, 3)');

    await write('theme.css', 'h1 { color: rgb(4, 5, 6); }');

    await expect(page.locator('h1')).toHaveCSS('color', 'rgb(4, 5, 6)');
  });

  test('renders the page again when a component changes', async ({ page }) => {
    await open(page, '/fs.html');
    await expect(page.locator('footer')).toHaveText('Old footer');

    await write('Footer.jsx', createFooter('New footer'));

    await expect(page.locator('footer')).toHaveText('New footer');
  });

  test('recovers from a component that fails to render', async ({ page }) => {
    await open(page, '/fs.html');
    await write('Footer.jsx', 'export default () => missing;\n');

    await expect(page.getByText('missing is not defined')).toBeVisible();

    await write('Footer.jsx', createFooter('Fixed footer'));

    await expect(page.locator('footer')).toHaveText('Fixed footer');
  });

  test('shows why a build fails in the open page', async ({ page }) => {
    await open(page, '/fs.html');
    await write('docs/fs.mdx', '# File system\n\n<Broken\n');

    await expect(page.getByText('Could not parse "docs/fs.mdx"')).toBeVisible();

    await write('docs/fs.mdx', '# File system\n\nReads files.\n');

    await expect(page.getByText('Reads files.')).toBeVisible();
  });
});
