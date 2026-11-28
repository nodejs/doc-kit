'use strict';

import { readFileSync } from 'node:fs';
import { rm, rmdir } from 'node:fs/promises';
import { findPackageJSON } from 'node:module';
import { join, posix } from 'node:path';

import { getGeneratorModule } from '#generators/loader.mjs';
import logger from '#logger/index.mjs';
import { enforceArray } from '#utils/array.mjs';
import { lazy, omitKeys } from '#utils/misc.mjs';

import { SALT_CONFIG_OMIT, SCHEMA, STATE_DIRECTORY } from './constants.mjs';
import { hash } from './hash.mjs';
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
  enabled: false,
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

/**
 * Reads the version of the package a module belongs to. Stored results are
 * keyed by it, so they aren't reused by the code of another version.
 *
 * @param {string} [module] - The module's URL
 * @returns {string | undefined}
 */
const versionOf = module => {
  const path = module && findPackageJSON(module);

  return path && JSON.parse(readFileSync(path, 'utf-8')).version;
};

const ownVersion = lazy(() => versionOf(import.meta.url));

/**
 * Converts an output path to the form the manifest uses: POSIX, relative.
 *
 * @param {string} path
 * @returns {string}
 */
const normalizePath = path => {
  // Joined to the output directory, so a leading slash doesn't matter
  const normalized = posix
    .normalize(path.replaceAll('\\', '/'))
    .replace(/^\/+/, '');

  // Checked here rather than when the manifest is loaded, where one such
  // path would have every generator build everything again
  if (normalized.startsWith('../')) {
    throw new Error(`"${path}" is outside the output directory`);
  }

  return normalized;
};

/**
 * Describes files as they are now.
 *
 * @param {string} output - The absolute output directory
 * @param {Iterable<string>} files - Relative to the output directory
 * @returns {Promise<import('./types').Files>} An empty stamp for a missing file
 */
const stampFiles = async (output, files) => {
  const stamps = await Promise.all(
    Array.from(files, async file => {
      const stamp = await stampOf(join(output, file));

      return [file, stamp ?? ''];
    })
  );

  return Object.fromEntries(stamps);
};

/**
 * Reads a result back from the file its generator wrote it to.
 *
 * @param {(path: string) => Promise<unknown>} read
 * @param {string} path
 * @returns {Promise<{ result: unknown } | undefined>} Nothing when it can't
 * be read, so that it is made again
 */
const readResult = async (read, path) => {
  try {
    return { result: await read(path) };
  } catch {
    return undefined;
  }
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
 * Creates a generator's section of the incremental state.
 *
 * Results are stored in the generator's own directory (see `openResults`).
 * Output files are written in place, and recorded with a stamp of how the
 * build left them. A file that no longer matches its stamp was changed by
 * something else since: it is written again rather than trusted, and it is
 * never removed.
 *
 * @param {GeneratorMetadata} generator
 * @param {Record<string, unknown>} config - The generator's configuration
 * @param {string} output - The absolute output directory
 * @param {import('./types').Outputs} [previous] - What the previous build recorded
 * @returns {Promise<{ section: import('./types').IncrementalSection, close(): Promise<import('./types').Outputs> }>}
 */
export const createSection = async (
  generator,
  config,
  output,
  previous = {}
) => {
  const { name, incremental: options = {} } = generator;

  // Read once, up front, so checking an item never touches the disk
  const current = await stampFiles(
    output,
    new Set(Object.values(previous).flatMap(Object.keys))
  );

  /** @type {Set<string>} The keys whose files are all as their build left them */
  const intact = new Set(
    Object.keys(previous).filter(key =>
      Object.entries(previous[key]).every(
        ([file, stamp]) => stamp !== '' && current[file] === stamp
      )
    )
  );

  const openStore = lazy(() =>
    openResults(join(output, STATE_DIRECTORY, name), options.lazy)
  );

  /** @type {Map<string, Array<string>>} The files this build recorded, by key */
  const outputs = new Map();

  /** @type {Set<string>} Keys of the results this build stored */
  const stored = new Set();

  let salt;
  let reused = 0;
  let total = 0;

  /**
   * @param {Array<unknown>} [parts] - Computed at run time
   * @returns {string}
   */
  const seal = (parts = []) =>
    (salt = hash(
      [SCHEMA, ownVersion(), name, versionOf(getGeneratorModule(generator))],
      omitKeys(config, [...SALT_CONFIG_OMIT, ...(options.omit ?? [])]),
      ...parts
    ));

  /**
   * @param {unknown} item
   * @param {import('./types').KeyOptions<unknown>['key']} key
   * @returns {string}
   */
  const keyOf = (item, key) =>
    hash((salt ??= seal()), ...enforceArray(key ? key(item) : item));

  /**
   * Counts an item for the summary.
   *
   * @param {boolean} fresh
   * @returns {boolean} `fresh`
   */
  const count = fresh => {
    total++;

    if (fresh) {
      reused++;
    }

    return fresh;
  };

  /** @type {import('./types').IncrementalSection} */
  const section = {
    enabled: true,

    /** @type {import('./types').IncrementalSection['reuse']} */
    async *reuse(items, make, { key, file, read } = {}) {
      // A generator that writes each result to a file of its own reads it
      // back from there; the others' are stored
      const store = file ? undefined : await openStore();

      yield* reuseResults(items, make, {
        name,

        /** @param {unknown} item */
        open(item) {
          const itemKey = keyOf(item, key);

          let load;

          if (store) {
            if (store.claim(itemKey)) {
              load = store.load.bind(store, itemKey);
            }
          } else {
            const path = normalizePath(file(item));

            outputs.set(itemKey, [path]);

            if (intact.has(itemKey)) {
              load = readResult.bind(undefined, read, join(output, path));
            }
          }

          count(load !== undefined);

          return { key: itemKey, load };
        },

        /**
         * @param {string} itemKey
         * @param {unknown} result
         */
        async save(itemKey, result) {
          if (store && !stored.has(itemKey)) {
            stored.add(itemKey);

            await store.save(itemKey, result);
          }
        },
      });
    },

    /** @type {import('./types').IncrementalSection['partition']} */
    partition(items, { key, files }) {
      const stale = [];

      for (const item of items) {
        const itemKey = keyOf(item, key);
        const isFresh = count(intact.has(itemKey));

        // The same key always writes the same files
        outputs.set(
          itemKey,
          isFresh
            ? Object.keys(previous[itemKey])
            : enforceArray(files(item)).map(normalizePath)
        );

        if (!isFresh) {
          stale.push(item);
        }
      }

      return stale;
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

      seal(await compute());
    },

    digest: hash,
  };

  return {
    section,

    /**
     * Removes the previous build's files and results that this build did not
     * use, and returns the files it recorded, as they are now.
     *
     * @returns {Promise<import('./types').Outputs>}
     */
    async close() {
      const stamps = await stampFiles(
        output,
        new Set([...outputs.values()].flat())
      );

      const recorded = Object.fromEntries(
        Array.from(outputs, ([key, files]) => [
          key,
          Object.fromEntries(files.map(file => [file, stamps[file]])),
        ])
      );

      // What this build no longer writes is only removed while it is still
      // as its build left it
      const before = Object.assign({}, ...Object.values(previous));
      const left = await stampFiles(
        output,
        Object.keys(before).filter(file => !Object.hasOwn(stamps, file))
      );

      const removed = Object.keys(left).filter(
        file => left[file] !== '' && left[file] === before[file]
      );

      await removeFiles(output, removed);

      const store = await openStore();
      const unused = await store.prune();

      if (total > 0 || removed.length > 0 || unused > 0) {
        incrementalLogger.info(
          `Reused ${reused} of ${total} items, removed ${removed.length} files and ${unused} stored files`,
          { generator: name }
        );
      }

      return recorded;
    },
  };
};
