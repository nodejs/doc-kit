import { readFileSync } from 'node:fs';
import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';

import { writeFile } from '#utils/file.mjs';
import { lazy } from '#utils/misc.mjs';

/**
 * Opens the directory a generator's results are stored in.
 *
 * `lazyField` names a field of a result to store in a second file, which is only
 * loaded once the field is read.
 *
 * @param {string} directory
 */
export const openResults = async directory => {
  const stored = new Set(await readdir(directory).catch(() => []));

  /** @type {Set<string>} */
  const used = new Set();

  /**
   * @param {string} key
   * @param {string} [lazyField]
   * @returns {Array<string>} The names of the files a result is stored in
   */
  const namesOf = (key, lazyField) =>
    lazyField ? [key, `${key}.${lazyField}`] : [key];

  return {
    /**
     * Marks a key as used by this build.
     *
     * @param {string} key
     * @param {string} [lazyField]
     * @returns {boolean} Whether a result is stored under it
     */
    claim(key, lazyField) {
      const files = namesOf(key, lazyField);

      for (const name of files) {
        used.add(name);
      }

      return files.every(name => stored.has(name));
    },

    /**
     * @param {string} key
     * @param {string} [lazyField]
     * @returns {Promise<unknown>}
     */
    async load(key, lazyField) {
      const [file, lazyFile] = namesOf(key, lazyField);
      const result = deserialize(await readFile(join(directory, file)));

      if (lazyFile) {
        Object.defineProperty(result, lazyField, {
          get: lazy(() => deserialize(readFileSync(join(directory, lazyFile)))),
          enumerable: true,
        });
      }

      return result;
    },

    /**
     * @param {string} key
     * @param {unknown} result
     * @param {string} [lazyField]
     */
    async save(key, result, lazyField) {
      const [file, lazyFile] = namesOf(key, lazyField);
      let eager = result;

      if (lazyFile) {
        const { [lazyField]: field, ...rest } = result;

        // First, so a result that can be loaded always has its field
        await writeFile(join(directory, lazyFile), serialize(field));

        eager = rest;
      }

      await writeFile(join(directory, file), serialize(eager));
    },

    /** @returns {Promise<number>} How many unused files were removed */
    async prune() {
      const unused = stored.difference(used);

      await Promise.all(
        Array.from(unused, name => rm(join(directory, name), { force: true }))
      );

      return unused.size;
    },
  };
};
