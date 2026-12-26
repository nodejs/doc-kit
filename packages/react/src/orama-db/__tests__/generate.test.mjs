import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { createIncrementalStore } from '@doc-kit/core/incremental/index.mjs';
import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';
import { create, load, search } from '@orama/orama';
import { u } from 'unist-builder';

import { OUTPUT_FILE } from '../constants.mjs';
import { generate, processChunk } from '../generate.mjs';
import oramaDb from '../index.mjs';

const config = await setConfig({ target: ['orama-db'] });

// Return the saved index instead of writing it to disk
config['orama-db'].output = undefined;

// Processes each chunk on this thread
const worker = {
  async *stream(chunks) {
    for await (const chunk of chunks) {
      yield await processChunk(chunk);
    }
  },
};

const buildIndex = input => generate(input, worker);

const entry = (api, path, depth, name, slug, text) => ({
  api,
  path,
  heading: { depth, data: { name, slug } },
  content: u('root', [u('paragraph', [u('text', text)])]),
});

const fs = [
  entry('fs', '/fs', 1, 'File system', 'file-system', 'Files.'),
  entry('fs', '/fs', 2, 'Class: FileHandle', 'class-filehandle', 'A handle.'),
  entry('fs', '/fs', 3, 'readFile', 'readfile', 'Reads a file.'),
];

const http = [
  entry('http', '/http', 1, 'HTTP', 'http', 'Requests.'),
  entry('http', '/http', 2, 'request', 'request', 'Sends a request.'),
];

describe('orama-db', () => {
  it('produces the same output on every run', async () => {
    const first = await buildIndex([...fs, ...http]);
    const second = await buildIndex([...fs, ...http]);

    assert.equal(JSON.stringify(first), JSON.stringify(second));
  });

  it('produces the same output whatever order the modules arrive in', async () => {
    const forward = await buildIndex([...fs, ...http]);
    const reversed = await buildIndex([...http, ...fs]);

    assert.equal(JSON.stringify(forward), JSON.stringify(reversed));
  });

  it('keeps each module hierarchical title', async () => {
    const db = create({ schema: {} });
    load(db, await buildIndex([...http, ...fs]));

    const { hits } = await search(db, { term: 'readFile' });

    assert.equal(hits[0].document.title, 'Class: FileHandle > readFile');
  });

  it('describes a section in plain text', async () => {
    const { docs } = await buildIndex([
      entry('a', '/a', 1, 'A', 'a', 'A Promise<string>.'),
    ]);

    assert.equal(Object.values(docs.docs)[0].description, 'A Promise<string>.');
  });

  it('can still be searched', async () => {
    const db = create({ schema: {} });
    load(db, await buildIndex([...fs, ...http]));

    const { hits } = await search(db, { term: 'request' });

    assert.equal(hits[0].document.href, '/http.html#request');
  });

  it('writes the index rather than returning it, with an output', async t => {
    const output = await mkdtemp(join(tmpdir(), 'orama-db-'));

    t.after(() => rm(output, { recursive: true }));

    const expected = await buildIndex(fs);

    t.mock.property(config['orama-db'], 'output', output);

    const returned = await buildIndex(fs);
    const written = await readFile(join(output, 'orama-db.json'), 'utf-8');

    assert.equal(returned, undefined);
    assert.equal(written, JSON.stringify(expected, null, 2));
  });

  it('is only written again by an incremental build when an entry changed', async t => {
    const output = await mkdtemp(join(tmpdir(), 'orama-db-'));

    t.after(() => rm(output, { recursive: true }));
    t.mock.property(config['orama-db'], 'output', output);

    const build = async input => {
      const store = createIncrementalStore({ enabled: true });
      const incremental = await store.section(oramaDb, { output });
      const result = await generate(input, worker, { incremental });

      await store.save();

      return result;
    };

    const file = join(output, OUTPUT_FILE);

    await build(fs);
    const written = await readFile(file, 'utf-8');

    await build(fs);
    const kept = await readFile(file, 'utf-8');

    await build([...fs, ...http]);
    const changed = await readFile(file, 'utf-8');

    assert.equal(kept, written);
    assert.match(changed, /Sends a request/);
  });
});
