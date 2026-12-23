'use strict';

import { readFileSync } from 'node:fs';
import { deserialize } from 'node:v8';

/**
 * @param {string} file
 * @param {unknown} cause
 * @returns {Error}
 */
export const createReadError = (file, cause) =>
  new Error(`Cannot read ${file}; delete it and build again`, { cause });

/**
 * Creates a stored result that is only loaded once one of its fields is read.
 * Its fields are getters rather than a proxy's, so it can still be sent to a
 * worker, which gets a plain copy.
 *
 * @param {string} file - Where the result is stored
 * @param {Array<string>} fields - Every field of the result
 * @returns {object}
 */
export const createLazyResult = (file, fields) => {
  let result;

  /**
   * Loads the result. A getter can't wait, so this is synchronous.
   *
   * @returns {object}
   */
  const load = () => {
    try {
      const data = readFileSync(file);

      return deserialize(data);
    } catch (cause) {
      throw createReadError(file, cause);
    }
  };

  const descriptors = fields.map(field => [
    field,
    {
      enumerable: true,
      /** @returns {unknown} */
      get: () => (result ??= load())[field],
    },
  ]);

  return Object.defineProperties({}, Object.fromEntries(descriptors));
};
