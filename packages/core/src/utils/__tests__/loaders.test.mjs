import assert from 'node:assert/strict';
import { relative, resolve } from 'node:path';
import { describe, it, mock, afterEach } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

let fileContent = 'hello from file';
mock.module('node:fs/promises', {
  exports: {
    readFile: async () => fileContent,
  },
});

const { toURL, loadFromURL, importFromURL } = await import('../loaders.mjs');

describe('toURL', () => {
  it('should take a URL object', () => {
    const url = new URL('https://nodejs.org');
    assert.strictEqual(toURL(url).href, url.href);
  });

  it('should parse a URL string into a URL object', () => {
    assert.strictEqual(toURL('https://nodejs.org/api').hostname, 'nodejs.org');
  });

  it('should take anything else as a path from the working directory', () => {
    assert.strictEqual(
      toURL('docs/index.md').href,
      pathToFileURL(resolve('docs/index.md')).href
    );
  });

  it('should take an absolute path as a file, whatever it starts with', () => {
    const path = resolve('C:', 'docs', 'CHANGELOG.md');

    assert.strictEqual(toURL(path).href, pathToFileURL(path).href);
  });
});

describe('loadFromURL', () => {
  afterEach(() => mock.restoreAll());

  it('should read content from the filesystem for a plain file path', async () => {
    fileContent = 'file content';
    const result = await loadFromURL('/some/path/file.txt');
    assert.strictEqual(result, 'file content');
  });

  it('should read content from the filesystem for a file: URL', async () => {
    fileContent = 'from file url';
    const result = await loadFromURL(new URL('file:///some/file.txt'));
    assert.strictEqual(result, 'from file url');
  });

  it('should fetch content from an http URL', async () => {
    mock.method(
      globalThis,
      'fetch',
      async () => new Response('fetched content')
    );

    const result = await loadFromURL('https://nodejs.org/data.txt');
    assert.strictEqual(result, 'fetched content');
  });

  it('should fail on an error response', async () => {
    mock.method(
      globalThis,
      'fetch',
      async () => new Response('error page', { status: 404 })
    );

    await assert.rejects(loadFromURL('https://nodejs.org/data.txt'), {
      message: 'Could not download https://nodejs.org/data.txt: 404',
    });
  });

  it('should fail when the server takes too long', async () => {
    mock.method(AbortSignal, 'timeout', () =>
      AbortSignal.abort(new Error('timed out'))
    );

    await assert.rejects(loadFromURL('https://nodejs.org/data.txt'), {
      message: 'timed out',
    });
  });
});

describe('importFromURL', () => {
  it('should give a module without a default export whole', async () => {
    const mod = await importFromURL(new URL('../loaders.mjs', import.meta.url));

    assert.strictEqual(typeof mod.loadFromURL, 'function');
    assert.strictEqual(typeof mod.importFromURL, 'function');
  });

  it('should give the default export of a module that has one', async () => {
    const mod = await importFromURL(new URL('../array.mjs', import.meta.url));
    const direct = await import('../array.mjs');

    assert.strictEqual(mod.enforceArray, direct.enforceArray);
  });

  it('should import a path relative to the working directory', async () => {
    const path = relative(
      process.cwd(),
      fileURLToPath(new URL('../array.mjs', import.meta.url))
    );

    assert.strictEqual(
      typeof (await importFromURL(path)).enforceArray,
      'function'
    );
  });
});
