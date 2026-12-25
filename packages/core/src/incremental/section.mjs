'use strict';

import { rm, rmdir } from 'node:fs/promises';
import { join, posix } from 'node:path';

import logger from '#logger/index.mjs';
import { enforceArray } from '#utils/array.mjs';
import { lazy, omitKeys } from '#utils/misc.mjs';

import packageJSON from '../../package.json' with { type: 'json' };
import { IGNORED_CONFIG, STATE_DIRECTORY } from './constants.mjs';
import { hash, hashLockfile } from './hash.mjs';
import { stampOf } from './manifest.mjs';
import { reuseResults } from './reuse.mjs';
import { openResults } from './store.mjs';

const incrementalLogger = logger.child('incremental');

/**
 * The section used when incremental building is off: every item is stale, and
 * nothing is stored or removed.
 *
 * @type {import('./types').IncrementalSection}
 */
export const DISABLED_SECTION = Object.freeze({
  /** @returns {AsyncIterable<Array<unknown>>} */
  reuse: (items, make) => make(items),
  /** @returns {Array<unknown>} */
  partition: items => items,
  /** @returns {void} */
  record: () => {},
  /** @returns {Promise<void>} */
  salt: async () => {},
  /** @returns {string} */
  digest: () => '',
});

// The lockfile covers the generators, the plugins and the other dependencies.
// An install without one is only told apart by doc-kit's version
const installation = lazy(() => [
  packageJSON.version,
  hashLockfile(import.meta.dirname),
]);

/**
 * Converts an output path to the form the manifest uses: POSIX, relative.
 *
 * @param {string} path
 * @returns {string}
 */
const normalizePath = path => {
  const normalized = posix
    .normalize(path.replaceAll('\\', '/'))
    .replace(/^\/+/, '');

  // Recorded files can be deleted by a later build
  if (normalized.startsWith('../')) {
    throw new Error(`"${path}" is outside the output directory`);
  }

  return normalized;
};

/**
 * @param {string} output - The absolute output directory
 * @param {Iterable<string>} files - Relative to the output directory
 * @returns {Promise<import('./types').Files>} Each file's current stamp
 */
const stampFiles = async (output, files) => {
  const stamps = await Promise.all(
    Array.from(files, async file => [file, await stampOf(join(output, file))])
  );

  return Object.fromEntries(stamps);
};

/**
 * Removes files, then any directories left empty.
 *
 * @param {string} output - The absolute output directory
 * @param {Array<string>} files - Relative to the output directory
 */
const removeFiles = async (output, files) => {
  await Promise.all(files.map(file => rm(join(output, file), { force: true })));

  for (const file of files) {
    for (
      let directory = posix.dirname(file);
      directory !== '.';
      directory = posix.dirname(directory)
    ) {
      try {
        await rmdir(join(output, directory));
      } catch {
        // Not empty, or already removed
        break;
      }
    }
  }
};

/**
 * Removes the files the previous build recorded and this one did not, unless
 * something else changed them since.
 *
 * @param {string} output - The absolute output directory
 * @param {import('./types').Outputs} previous
 * @param {import('./types').Files} recorded - By this build
 * @returns {Promise<number>} How many were removed
 */
const removeStaleFiles = async (output, previous, recorded) => {
  const before = Object.assign({}, ...Object.values(previous));

  // Stamped again, as on a case-insensitive file system this build may have
  // written one of these under another name
  const left = await stampFiles(
    output,
    Object.keys(before).filter(file => !Object.hasOwn(recorded, file))
  );

  const unused = Object.keys(left).filter(
    file => left[file] !== '' && left[file] === before[file]
  );

  await removeFiles(output, unused);

  return unused.length;
};

/**
 * Output files are recorded with a stamp. One that no longer matches its stamp
 * was changed by something else: it is written again, and never removed.
 *
 * @param {string} name - The generator's name
 * @param {Record<string, unknown>} config
 * @param {string} output - The absolute output directory
 * @param {import('./types').Outputs} [previous] - What the previous build recorded
 * @returns {Promise<{ section: import('./types').IncrementalSection, close(): Promise<import('./types').Outputs> }>}
 */
export const createSection = async (name, config, output, previous = {}) => {
  const current = await stampFiles(
    output,
    new Set(Object.values(previous).flatMap(Object.keys))
  );

  /** @type {Set<string>} The keys whose files are all as the build left them */
  const intact = new Set(
    Object.keys(previous).filter(key =>
      Object.entries(previous[key]).every(
        ([file, stamp]) => stamp !== '' && current[file] === stamp
      )
    )
  );

  const openStore = lazy(() =>
    openResults(join(output, STATE_DIRECTORY, name))
  );

  /** @type {Map<string, Array<string>>} The files this build recorded, by key */
  const outputs = new Map();

  const base = hash(installation(), name, omitKeys(config, IGNORED_CONFIG));

  let salt;
  let reused = 0;
  let total = 0;

  /**
   * @param {unknown} parts - What identifies an item: one value or an array
   * @returns {string}
   */
  const keyOf = parts => hash((salt ??= base), ...enforceArray(parts));

  /** @type {import('./types').IncrementalSection} */
  const section = {
    /** @type {import('./types').IncrementalSection['reuse']} */
    async *reuse(items, make, { key, file, read, lazy: lazyField } = {}) {
      const store = file ? undefined : await openStore();

      yield* reuseResults(items, make, {
        name,

        /** @param {unknown} item */
        async open(item) {
          const itemKey = keyOf(key ? await key(item) : item);

          let load;

          if (store) {
            if (store.claim(itemKey, lazyField)) {
              load = store.load.bind(store, itemKey, lazyField);
            }
          } else {
            const path = normalizePath(file(item));

            outputs.set(itemKey, [path]);

            if (intact.has(itemKey)) {
              load = read.bind(undefined, join(output, path));
            }
          }

          total++;
          reused += load ? 1 : 0;

          return { key: itemKey, load };
        },

        /** @returns {Promise<void> | undefined} */
        save: (itemKey, result) => store?.save(itemKey, result, lazyField),
      });
    },

    /** @type {import('./types').IncrementalSection['partition']} */
    partition(items, { key, files }) {
      return items.filter(item => {
        const itemKey = keyOf(key ? key(item) : item);
        const isFresh = intact.has(itemKey);

        outputs.set(itemKey, enforceArray(files(item)).map(normalizePath));

        total++;
        reused += isFresh ? 1 : 0;

        return !isFresh;
      });
    },

    /** @type {import('./types').IncrementalSection['record']} */
    record(label, ...files) {
      outputs.set(label, files.map(normalizePath));
    },

    /** @type {import('./types').IncrementalSection['salt']} */
    async salt(compute) {
      if (salt !== undefined) {
        throw new Error(`"${name}" salted after its keys were derived`);
      }

      salt = hash(base, ...(await compute()));
    },

    digest: hash,
  };

  return {
    section,

    /** @returns {Promise<import('./types').Outputs>} What this build recorded */
    async close() {
      const stamps = await stampFiles(
        output,
        new Set([...outputs.values()].flat())
      );

      const removed = await removeStaleFiles(output, previous, stamps);

      const store = await openStore();
      const unused = await store.prune();

      if (total > 0) {
        incrementalLogger.info(
          `Reused ${reused} of ${total} items, removed ${removed} files and ${unused} stored results`,
          { generator: name }
        );
      }

      return Object.fromEntries(
        Array.from(outputs, ([key, files]) => [
          key,
          Object.fromEntries(files.map(file => [file, stamps[file]])),
        ])
      );
    },
  };
};
