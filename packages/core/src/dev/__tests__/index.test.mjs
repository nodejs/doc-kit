import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it, mock } from 'node:test';

let served;

const log = {
  debug() {},
  error() {},
  info(message) {
    [served] = /http:\S+(?=\/ )/.exec(message) ?? [served];
  },
};

mock.module('#logger/index.mjs', {
  exports: { default: { ...log, child: () => log, getLogLevel: () => 0 } },
});

const root = await realpath(await mkdtemp(join(tmpdir(), 'doc-kit-dev-test-')));

after(() => rm(root, { recursive: true, force: true }));

/**
 * Writes a generator module, and returns its path.
 *
 * @param {string} name
 * @param {string} body - Its other properties
 */
const createGeneratorModule = async (name, body) => {
  const path = join(root, `${name}.mjs`);

  await writeFile(path, `export default { name: '${name}', ${body} };`);

  return path;
};

const { IGNORED_FILES } = await import('../constants.mjs');
const { startDev } = await import('../index.mjs');

const reader = await createGeneratorModule(
  'reader',
  'generate: () => globalThis.read()'
);
const site = await createGeneratorModule(
  'site',
  `dependsOn: ${JSON.stringify(reader)},
   generate: () => { throw new Error('Not in dev mode'); },
   dev: options => globalThis.createSite(options)`
);
const other = await createGeneratorModule(
  'other',
  "generate: () => { throw new Error('Not served'); }"
);

// Hidden, so only watched for being the input's
const docs = join(root, '.docs');
const files = join(root, 'files');

const configuration = {
  threads: 1,
  chunkSize: 1,
  global: { output: join(root, 'out') },
  reader: { input: [join(docs, '*.md')], ignore: [join(docs, 'ignored.md')] },
  site: {},
  other: {},
};

const address = { host: 'localhost', port: 0 };

describe('IGNORED_FILES', () => {
  it('matches what is not part of the site', () => {
    for (const path of [
      'node_modules/a/index.js',
      'www/node_modules',
      '.git/HEAD',
      'docs/.DS_Store',
      'docs/.fs.md.swp',
      'docs/fs.md~',
      'dev.log',
    ]) {
      assert.match(path, IGNORED_FILES);
    }

    for (const path of ['.env', '.env.local', 'docs/fs.md', 'my.theme.css']) {
      assert.doesNotMatch(path, IGNORED_FILES);
    }
  });
});

describe('startDev', () => {
  it('rejects targets that it can not serve', async () => {
    await assert.rejects(
      startDev({ ...configuration, target: [other] }, address),
      /needs a target it can serve/
    );
  });

  it('serves each build, surviving those that fail', async t => {
    // Other tests write to the working directory, which is watched
    process.chdir(root);

    await mkdir(docs);
    await mkdir(files);
    await writeFile(join(files, 'asset.txt'), 'An asset');
    await writeFile(join(files, '__events'), 'A file');

    let content;
    let invalidated = Promise.withResolvers();

    globalThis.createSite = async () => ({
      output: files,
      invalidate: () => invalidated.resolve(),
      update: async input => {
        content = input;
      },
      render: async path =>
        path === 'page' ? { status: 200, html: content } : undefined,
    });
    globalThis.read = async () => {
      throw new Error('Broken <file>');
    };

    const controller = new AbortController();
    t.after(() => controller.abort());

    await startDev(
      { ...configuration, target: [other, site] },
      { ...address, signal: controller.signal }
    );

    /** @param {string} path */
    const get = async path => {
      const response = await fetch(`${served}${path}`);

      return [response.status, await response.text()];
    };

    const [status, error] = await get('/page');
    assert.equal(status, 500);
    assert.match(error, /Broken &lt;file&gt;/);

    const events = await fetch(`${served}/__events`, {
      headers: { accept: 'text/event-stream' },
    });
    const updates = events.body.getReader();
    t.after(() => updates.cancel());

    globalThis.read = async () => 'Fixed';
    await writeFile(join(docs, 'fs.md'), '# File system');

    // macOS also reports files made just before, so other builds can come first
    let page;

    while (!page?.startsWith('Fixed<script>')) {
      await updates.read();
      [, page] = await get('/page');
    }

    assert.deepEqual(await get('/asset.txt'), [200, 'An asset']);
    assert.deepEqual(await get('/__events'), [200, 'A file']);

    const [missing] = await get('/missing');
    assert.equal(missing, 404);

    // Not a source file
    invalidated = Promise.withResolvers();
    await writeFile(join(docs, 'ignored.md'), '# Ignored');
    await invalidated.promise;
  });
});
