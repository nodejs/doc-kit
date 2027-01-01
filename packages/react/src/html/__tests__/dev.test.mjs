import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import getConfig, {
  setConfig,
} from '@doc-kit/core/utils/configuration/index.mjs';

import { createSite } from '../dev.mjs';

/**
 * A bundler whose library renders the pages with `text`, and counts how often
 * it is imported.
 */
const createBundler = () => {
  const bundler = {
    text: 'first',
    builds: 0,

    async buildServer({ outDir }) {
      const path = join(outDir, 'library.mjs');

      bundler.builds++;

      await writeFile(
        path,
        `globalThis.imports++;
         export const islands = new Set();
         export const components = {};
         export const renderPage = contents => '${bundler.text} ' + contents.join();`
      );

      return pathToFileURL(path).href;
    },

    async buildClient({ config }) {
      if (bundler.text === 'broken') {
        throw new Error('Broken component');
      }

      await writeFile(join(config.output, 'client.js'), '');

      return { scripts: ['client.js'], preloads: [], stylesheets: [] };
    },
  };

  return bundler;
};

/** @param {string} content */
async function* createInput(content) {
  const data = {
    api: 'fs',
    path: '/fs',
    basename: 'fs',
    heading: { data: { name: 'File system' } },
  };

  yield [{ data, headings: [], content: `return { default: '${content}' };` }];
  yield [{ manifest: [] }];
}

describe('createSite', () => {
  let directory;
  let bundler;
  let site;

  beforeEach(async () => {
    await setConfig({ target: ['html', 'orama-db', 'json'], input: ['*.md'] });

    directory = await mkdtemp(join(tmpdir(), 'doc-kit-site-test-'));
    bundler = createBundler();
    globalThis.imports = 0;

    getConfig('html').bundler = bundler;
    site = await createSite({ directory });
  });

  afterEach(() => rm(directory, { recursive: true, force: true }));

  /** @param {RegExp} expected */
  const assertRendered = async expected => {
    const { html } = await site.render('fs');

    assert.match(html, expected);
  };

  it('hides what comes from targets that are not run', () => {
    const { showSearchBox, showJSONLink } = getConfig('html');

    assert.deepEqual([showSearchBox, showJSONLink], [false, false]);
  });

  it('only bundles, and imports the library, again when needed', async () => {
    await site.update(createInput('old'));
    assert.deepEqual(await readdir(site.output), ['client.js']);
    await assertRendered(/first old/);

    // An edit that leaves the list of pages as it was
    await site.update(createInput('new'));
    await assertRendered(/first new/);
    assert.deepEqual([bundler.builds, globalThis.imports], [1, 1]);

    // A file the library does not have
    site.invalidate();
    await site.update(createInput('new'));
    assert.deepEqual([bundler.builds, globalThis.imports], [2, 1]);

    bundler.text = 'second';
    site.invalidate();
    await site.update(createInput('new'));
    await assertRendered(/second new/);
    assert.deepEqual([bundler.builds, globalThis.imports], [3, 2]);
  });

  it('bundles again after a failure, whatever changes next', async () => {
    bundler.text = 'broken';
    await assert.rejects(site.update(createInput('old')), /Broken component/);

    bundler.text = 'fixed';
    await site.update(createInput('old'));
    await assertRendered(/fixed old/);
  });
});
