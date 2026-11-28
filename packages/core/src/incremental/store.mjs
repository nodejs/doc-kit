'use strict';

import { readFileSync } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';

import { writeFile } from '#utils/file.mjs';
import { lazy } from '#utils/misc.mjs';

/**
 * Opens the directory a generator's results are stored in, one file per key.
 *
 * @param {string} directory
 * @param {string} [lazyField] - A field of each result to store in a second
 * file, which is only loaded once the field is read
 */
export const openResults = async (directory, lazyField) => {
  const stored = new Set(await readdir(directory).catch(() => []));

  /** @type {Set<string>} */
  const used = new Set();

  /**
   * @param {string} key
   * @returns {string} The file name of a result's lazy field
   */
  const lazyName = key => `${key}.${lazyField}`;

  return {
    /**
     * Marks a key as used by this build.
     *
     * @param {string} key
     * @returns {boolean} Whether a result is stored under it
     */
    claim(key) {
      used.add(key);

      if (lazyField) {
        used.add(lazyName(key));
      }

      return stored.has(key);
    },

    /**
     * @param {string} key
     * @returns {Promise<unknown>}
     */
    async load(key) {
      const result = deserialize(await readFile(join(directory, key)));

      if (lazyField) {
        const file = join(directory, lazyName(key));

        Object.defineProperty(result, lazyField, {
          get: lazy(() => deserialize(readFileSync(file))),
          enumerable: true,
        });
      }

      return result;
    },

    /**
     * @param {string} key
     * @param {unknown} result
     */
    async save(key, result) {
      let eager = result;

      if (lazyField) {
        const { [lazyField]: field, ...rest } = result;

        // First, so a result that can be loaded always has its field
        await writeFile(join(directory, lazyName(key)), serialize(field));

        eager = rest;
      }

      await writeFile(join(directory, key), serialize(eager));
    },

    /**
     * Removes the results this build did not use.
     *
     * @returns {Promise<number>} How many were removed
     */
    async prune() {
      const unused = stored.difference(used);

      await Promise.all(
        Array.from(unused, name => rm(join(directory, name), { force: true }))
      );

      return unused.size;
    },
  };
};
