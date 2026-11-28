'use strict';

import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { BODY_SUFFIX } from '../constants.mjs';
import { openResults } from '../store.mjs';

const createDirectory = async context => {
  const directory = await mkdtemp(join(tmpdir(), 'doc-kit-store-'));
  context.after(() => rm(directory, { recursive: true, force: true }));

  return directory;
};

/**
 * Stores a result under `key`, and loads it back.
 */
const roundTrip = async (directory, result, field) => {
  const results = await openResults(directory, field);

  await results.save('key', result);

  return (await results.load('key')).result;
};

/**
 * A page whose `content` holds most of it, and shares a node with `heading`.
 */
const createPage = () => {
  const heading = { type: 'heading', depth: 1 };

  return {
    api: 'fs',
    content: { type: 'root', children: [heading, { type: 'paragraph' }] },
    heading,
  };
};

describe('openResults', () => {
  it('loads what was saved', async context => {
    const directory = await createDirectory(context);
    const page = createPage();

    const loaded = await roundTrip(directory, page);

    assert.deepEqual(loaded, page);
    assert.deepEqual(await readdir(directory), ['key']);
  });

  it('loads nothing for a missing or unreadable result', async context => {
    const directory = await createDirectory(context);

    await writeFile(join(directory, 'corrupt'), '');

    for (const field of [undefined, 'content']) {
      const results = await openResults(directory, field);

      assert.equal(await results.load('missing'), undefined);
      assert.equal(await results.load('corrupt'), undefined);
    }
  });

  it('removes the files this build did not claim', async context => {
    const directory = await createDirectory(context);
    const first = await openResults(directory, 'content');

    await first.save('kept', createPage());
    await first.save('unused', createPage());
    await writeFile(join(directory, 'interrupted.tmp'), '');

    const second = await openResults(directory, 'content');

    assert.equal(second.claim('kept'), true);
    assert.equal(second.claim('new'), false);
    assert.equal(await second.prune(), 3);

    assert.deepEqual((await readdir(directory)).toSorted(), [
      'kept',
      `kept${BODY_SUFFIX}`,
    ]);
  });

  describe('with a field loaded on first use', () => {
    it('loads the other fields without reading the field', async context => {
      const directory = await createDirectory(context);
      const loaded = await roundTrip(directory, createPage(), 'content');

      await rm(join(directory, `key${BODY_SUFFIX}`));

      assert.equal(loaded.api, 'fs');
      assert.deepEqual(loaded.heading, { type: 'heading', depth: 1 });
      assert.deepEqual(Object.keys(loaded), ['api', 'content', 'heading']);
      assert.throws(
        () => loaded.content,
        error => error.message.includes(join(directory, `key${BODY_SUFFIX}`))
      );
    });

    it('loads the field as it was saved, sharing its objects with the other fields', async context => {
      const directory = await createDirectory(context);
      const page = createPage();
      const loaded = await roundTrip(directory, page, 'content');

      // Before the field is loaded
      loaded.heading.depth = 2;

      assert.equal(loaded.content.children[0], loaded.heading);
      assert.equal(loaded.content.children[0].depth, 2);
      assert.deepEqual(loaded.content.children[1], { type: 'paragraph' });

      // Saving left the result as it was
      assert.deepEqual(page, createPage());
      assert.equal(page.content.children[0], page.heading);
    });

    it("loads each element's field of an array result", async context => {
      const directory = await createDirectory(context);
      const shared = { type: 'link' };

      const entries = [
        { api: 'fs', content: { children: [shared] }, link: shared },
        { api: 'zlib' },
        { api: 'path', content: { children: [shared] } },
      ];

      const loaded = await roundTrip(directory, entries, 'content');

      assert.deepEqual(
        loaded.map(({ api }) => api),
        ['fs', 'zlib', 'path']
      );
      assert.deepEqual(loaded, entries);
      assert.equal(loaded[2].content.children[0], loaded[0].link);
    });

    it('keeps a value the field is set to before it is read', async context => {
      const directory = await createDirectory(context);
      const loaded = await roundTrip(directory, createPage(), 'content');

      loaded.content = 'replaced';

      assert.equal(loaded.content, 'replaced');
      assert.deepEqual(Object.keys(loaded), ['api', 'content', 'heading']);
    });

    it('clones to the whole result', async context => {
      const directory = await createDirectory(context);
      const loaded = await roundTrip(directory, createPage(), 'content');

      const clone = structuredClone(loaded);

      assert.deepEqual(clone, createPage());
      assert.equal(clone.content.children[0], clone.heading);
    });
  });
});
