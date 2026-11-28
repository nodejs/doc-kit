'use strict';

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { readJSON, writeFile, writeJSON } from '#utils/file.mjs';

import { BODY_SUFFIX, SCHEMA, STATE_DIRECTORY } from '../constants.mjs';
import { createIncrementalStore } from '../index.mjs';
import {
  loadManifest,
  manifestPath,
  saveManifest,
  stampOf,
} from '../manifest.mjs';
import { DISABLED_SECTION } from '../section.mjs';

const createOutput = async context => {
  const output = await mkdtemp(join(tmpdir(), 'doc-kit-incremental-'));
  context.after(() => rm(output, { recursive: true, force: true }));

  return output;
};

const html = { name: 'html' };

const open = async (output, config = {}, generator = html) => {
  const store = createIncrementalStore({ enabled: true });

  return {
    store,
    section: await store.section(generator, { output, ...config }),
  };
};

const files = item => `${item.id}.html`;

const write = async (output, items) => {
  for (const item of items) {
    await writeFile(join(output, files(item)), item.id);
  }
};

/**
 * The given files as a build that left them as they are now records them.
 */
const stamped = async (output, ...names) =>
  Object.fromEntries(
    await Promise.all(
      names.map(async name => [name, (await stampOf(join(output, name))) ?? ''])
    )
  );

/**
 * Runs a build whose `reuse` makes an upper-cased copy of each item, and
 * returns the items it was asked to make.
 */
const build = async (output, items, { generator = html, ...options } = {}) => {
  const { store, section } = await open(output, {}, generator);
  const made = [];

  const results = await Array.fromAsync(
    section.reuse(
      items,
      async function* (stale) {
        for await (const batch of stale) {
          made.push(...batch);

          yield batch.map(item => ({ id: item.id.toUpperCase() }));
        }
      },
      options
    )
  );

  await store.save();

  return { results: results.flat(), made, section };
};

describe('createIncrementalStore', () => {
  it('returns the disabled section when off or without an output', async context => {
    const output = await createOutput(context);
    const disabled = createIncrementalStore({ enabled: false });

    assert.equal(await disabled.section(html, { output }), DISABLED_SECTION);
    assert.equal(DISABLED_SECTION.enabled, false);
    assert.equal((await open(output)).section.enabled, true);
    assert.equal(
      await createIncrementalStore({ enabled: true }).section(html, {}),
      DISABLED_SECTION
    );

    await disabled.save();
    assert.equal(existsSync(manifestPath(output)), false);
  });

  it('keeps the entries of generators that did not run, one manifest per output', async context => {
    const output = await createOutput(context);
    const other = await createOutput(context);

    await saveManifest(output, {
      schema: SCHEMA,
      generators: {
        json: { j: { 'a.json': '1:1' } },
        html: { h: { 'a.html': '1:1' } },
      },
    });

    const store = createIncrementalStore({ enabled: true });

    (await store.section(html, { output })).record('x', 'b.html');
    (await store.section({ name: 'sitemap' }, { output })).record('x', 's.xml');
    (await store.section(html, { output: other })).record('x', 'c.html');

    assert.equal(
      await store.section(html, { output }),
      await store.section(html, { output })
    );

    await store.save();

    assert.deepEqual((await loadManifest(output)).manifest.generators, {
      json: { j: { 'a.json': '1:1' } },
      html: { x: { 'b.html': '' } },
      sitemap: { x: { 's.xml': '' } },
    });
    assert.deepEqual((await loadManifest(other)).manifest.generators, {
      html: { x: { 'c.html': '' } },
    });
    assert.deepEqual(await readdir(join(output, STATE_DIRECTORY)), [
      'manifest.json',
    ]);
  });
});

describe('partition', () => {
  it('treats an item as fresh when the files its key wrote are as the build left them', async context => {
    const output = await createOutput(context);
    const a = { id: 'a' };
    const b = { id: 'b' };

    const first = await open(output);

    assert.deepEqual(first.section.partition([a, b], { files }), [a, b]);
    await write(output, [a]);
    await first.store.save();

    const recorded = (await loadManifest(output)).manifest.generators.html;

    assert.match(Object.keys(recorded)[0], /^[0-9a-f]{32}$/);
    assert.deepEqual(
      Object.assign({}, ...Object.values(recorded)),
      await stamped(output, 'a.html', 'b.html')
    );

    // `b`'s file was recorded but never written. The files of a fresh item
    // are the recorded ones
    const second = await open(output);

    assert.deepEqual(
      second.section.partition([{ id: 'a' }, b], {
        files: item => (assert.equal(item, b), files(item)),
      }),
      [b]
    );

    await second.store.save();

    assert.deepEqual(
      (await loadManifest(output)).manifest.generators.html,
      recorded
    );

    // The same item keyed differently, or with its file gone, is stale
    const third = await open(output);

    assert.deepEqual(
      third.section.partition([a], { files, key: () => 'other' }),
      [a]
    );

    await rm(join(output, 'a.html'));

    const fourth = await open(output);

    assert.deepEqual(fourth.section.partition([a], { files }), [a]);
  });

  it('treats an item as stale when its file changed since the build', async context => {
    const output = await createOutput(context);
    const a = { id: 'a' };

    const first = await open(output);
    first.section.partition([a], { files });
    await write(output, [a]);
    await first.store.save();

    await writeFile(join(output, 'a.html'), 'written by something else');

    const second = await open(output);

    assert.deepEqual(second.section.partition([a], { files }), [a]);
  });

  it('salts keys with the configuration, minus omitted keys, and the computed parts', async context => {
    const output = await createOutput(context);
    const a = { id: 'a' };

    const first = await open(output, { title: 'A', input: 'x' });
    await first.section.salt(() => ['run']);
    first.section.partition([a], { files });
    await write(output, [a]);
    await first.store.save();

    /**
     * Whether `a` is fresh under a configuration and a computed part.
     */
    const isFresh = async (config, part) => {
      const { section } = await open(output, config);

      await section.salt(() => [part]);

      return section.partition([a], { files }).length === 0;
    };

    assert.equal(await isFresh({ title: 'A', input: 'y' }, 'run'), true);
    assert.equal(await isFresh({ title: 'B', input: 'x' }, 'run'), false);
    assert.equal(await isFresh({ title: 'A', input: 'x' }, 'other'), false);

    await assert.rejects(
      first.section.salt(() => []),
      /salted after/
    );
    await DISABLED_SECTION.salt(() => assert.fail('computed'));
  });

  it('removes the files the previous build recorded and this one did not', async context => {
    const output = await createOutput(context);

    for (const file of ['kept.html', 'stale.html', 'api/fs/old.html']) {
      await writeFile(join(output, file), file);
    }

    await writeFile(join(output, 'mine.txt'), 'not doc-kit’s');

    await saveManifest(output, {
      schema: SCHEMA,
      generators: {
        html: {
          k: await stamped(output, 'kept.html', 'stale.html'),
          o: await stamped(output, 'api/fs/old.html', 'missing.html'),
        },
      },
    });

    const { store, section } = await open(output);

    section.record('label', 'kept.html');
    await store.save();

    assert.equal(existsSync(join(output, 'kept.html')), true);
    assert.equal(existsSync(join(output, 'mine.txt')), true);
    assert.equal(existsSync(join(output, 'stale.html')), false);
    // The emptied directory is removed too
    assert.equal(existsSync(join(output, 'api')), false);

    assert.deepEqual((await loadManifest(output)).manifest.generators.html, {
      label: await stamped(output, 'kept.html'),
    });
  });

  it('leaves alone a file it no longer writes that changed since the build', async context => {
    const output = await createOutput(context);

    await writeFile(join(output, 'untouched.html'), 'as built');
    await writeFile(join(output, 'changed.html'), 'as built');

    await saveManifest(output, {
      schema: SCHEMA,
      generators: {
        html: { k: await stamped(output, 'untouched.html', 'changed.html') },
      },
    });

    await writeFile(join(output, 'changed.html'), 'written by something else');

    const { store } = await open(output);

    await store.save();

    assert.equal(existsSync(join(output, 'untouched.html')), false);
    assert.equal(existsSync(join(output, 'changed.html')), true);
    assert.deepEqual((await loadManifest(output)).manifest.generators, {});
  });
});

describe('reuse', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  const c = { id: 'c' };

  it('makes only what the previous build did not store, in input order', async context => {
    const output = await createOutput(context);

    const first = await build(output, [a, c]);

    assert.deepEqual(first.made, [a, c]);
    assert.deepEqual(first.results, [{ id: 'A' }, { id: 'C' }]);

    // As batches, a stale item between two fresh ones
    const second = await build(
      output,
      (async function* () {
        yield [a];
        yield [b, c];
      })()
    );

    assert.deepEqual(second.made, [b]);
    assert.deepEqual(second.results, [{ id: 'A' }, { id: 'B' }, { id: 'C' }]);
  });

  it('removes stored results that are no longer used', async context => {
    const output = await createOutput(context);
    const stored = join(output, STATE_DIRECTORY, 'html');

    await build(output, [a, b]);
    assert.equal((await readdir(stored)).length, 2);

    await build(output, [a]);
    assert.equal((await readdir(stored)).length, 1);

    await build(output, []);
    assert.deepEqual(await readdir(stored), []);
  });

  it('makes a result again when the stored one cannot be loaded', async context => {
    const output = await createOutput(context);
    const stored = join(output, STATE_DIRECTORY, 'html');

    await build(output, [a, b]);

    const [name] = await readdir(stored);

    await writeFile(join(stored, name), 'not a result');

    const { made, results } = await build(output, [a, b]);

    assert.equal(made.length, 1);
    assert.deepEqual(results, [{ id: 'A' }, { id: 'B' }]);
  });

  it('stores the declared field apart, and gives the same results', async context => {
    const output = await createOutput(context);
    const generator = { name: 'html', incremental: { lazy: 'id' } };

    await build(output, [a], { generator });

    const { made, results } = await build(output, [a], { generator });
    const [key, body] = (
      await readdir(join(output, STATE_DIRECTORY, 'html'))
    ).toSorted();

    assert.deepEqual(made, []);
    assert.deepEqual(results, [{ id: 'A' }]);
    assert.equal(body, `${key}${BODY_SUFFIX}`);
  });

  it('reuses the results an interrupted build stored', async context => {
    const output = await createOutput(context);

    await build(output, [a]);

    // Makes `b`, and is never saved
    const { section } = await open(output);

    await Array.fromAsync(
      section.reuse([a, b], async function* (stale) {
        for await (const batch of stale) {
          yield batch.map(() => ({ id: 'B' }));
        }
      })
    );

    assert.deepEqual((await build(output, [a, b])).made, []);
  });

  it('keys an item made from a result by the key the result was stored under', async context => {
    const output = await createOutput(context);
    const pages = { name: 'pages' };

    /**
     * Makes results from the items, then pages from the results, and returns
     * the results that pages were made from.
     */
    const run = async items => {
      const { results } = await build(output, items);

      return (await build(output, results, { generator: pages })).made;
    };

    assert.deepEqual(await run([a, b]), [{ id: 'A' }, { id: 'B' }]);
    assert.deepEqual(await run([a, b]), []);

    // A different item giving the same result: the page is still made again
    assert.deepEqual(await run([a, { id: 'b', edited: true }]), [{ id: 'B' }]);
  });

  it('reads results from the files the generator wrote', async context => {
    const output = await createOutput(context);

    /**
     * Makes a document of each item, written to a file of its own.
     */
    const run = async items => {
      const { store, section } = await open(output);
      const made = [];

      const documents = await Array.fromAsync(
        section.reuse(
          items,
          async function* (stale) {
            for await (const batch of stale) {
              made.push(...batch);

              for (const { id } of batch) {
                await writeJSON(join(output, `${id}.json`), { id });
              }

              yield batch.map(({ id }) => ({ id }));
            }
          },
          { file: item => `${item.id}.json`, read: readJSON }
        )
      );

      await store.save();

      return { documents: documents.flat(), made };
    };

    await run([a, b]);

    assert.deepEqual(await run([a, b]), { documents: [a, b], made: [] });
    assert.equal(existsSync(join(output, STATE_DIRECTORY, 'html')), false);

    // A file that is no longer made is removed
    assert.deepEqual(await run([b]), { documents: [b], made: [] });
    assert.equal(existsSync(join(output, 'a.json')), false);
  });

  it('rethrows a failure in `make` after yielding the earlier results', async context => {
    const output = await createOutput(context);
    const { section } = await open(output);
    const results = [];

    await assert.rejects(async () => {
      const reused = section.reuse([a, b], async function* (stale) {
        await Array.fromAsync(stale);

        yield [{ id: 'A' }];

        throw new Error('boom');
      });

      for await (const batch of reused) {
        results.push(...batch);
      }
    }, /boom/);

    assert.deepEqual(results, [{ id: 'A' }]);
  });

  it('throws when `make` yields more or fewer results than it was given items', async context => {
    const output = await createOutput(context);
    const { section } = await open(output);

    /**
     * Reuses `a` and `b` with a `make` that yields the given results.
     */
    const reuse = results =>
      Array.fromAsync(
        section.reuse([a, b], async function* (stale) {
          await Array.fromAsync(stale);

          yield results;
        })
      );

    await assert.rejects(reuse([{}, {}, {}]), /"html" made more results/);
    await assert.rejects(reuse([{}]), /"html" made fewer results/);
  });
});
