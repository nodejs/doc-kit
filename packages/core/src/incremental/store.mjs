'use strict';

import { randomUUID } from 'node:crypto';
import { closeSync, openSync, readSync } from 'node:fs';
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { join } from 'node:path';
import {
  DefaultDeserializer,
  DefaultSerializer,
  deserialize,
  serialize,
} from 'node:v8';

import { lazy } from '#utils/misc.mjs';

import { BODY_SUFFIX } from './constants.mjs';

// Bytes at the start of a split result that hold its body's length
const LENGTH_BYTES = 4;

/**
 * @param {...unknown} values
 * @returns {Buffer} The values, one after the other. A value written after
 * another refers to the objects they share rather than holding a copy
 */
const serializeAll = (...values) => {
  const serializer = new DefaultSerializer();

  serializer.writeHeader();

  for (const value of values) {
    serializer.writeValue(value);
  }

  return serializer.releaseBuffer();
};

/**
 * The objects of a result that have the field to load on first use: the
 * result itself, or its elements.
 *
 * @param {unknown} result
 * @param {string} field
 * @returns {Array<object>}
 */
const holdersOf = (result, field) =>
  (Array.isArray(result) ? result : [result]).filter(
    element =>
      typeof element === 'object' &&
      element !== null &&
      Object.hasOwn(element, field)
  );

/**
 * Serializes a result in two parts: the result without the field, and the
 * field's values. The second part refers to the objects of the first, so a
 * node that is both in the field and next to it is the same object once both
 * are loaded.
 *
 * @param {unknown} result
 * @param {string} field
 * @returns {{ head: Buffer, body: Buffer }}
 */
const splitResult = (result, field) => {
  const holders = holdersOf(result, field);
  const values = holders.map(holder => holder[field]);

  let head;
  let whole;

  try {
    // The field keeps its place among the keys
    for (const holder of holders) {
      holder[field] = undefined;
    }

    head = serializeAll(result);
    whole = serializeAll(result, values);
  } finally {
    for (const [index, holder] of holders.entries()) {
      holder[field] = values[index];
    }
  }

  if (!whole.subarray(0, head.length).equals(head)) {
    throw new Error('A result was not serialized the same way twice');
  }

  const length = Buffer.alloc(LENGTH_BYTES);
  const body = whole.subarray(head.length);

  length.writeUInt32LE(body.length);

  return { head: Buffer.concat([length, head]), body };
};

/**
 * Loads a result stored in two parts. The field's values are read from `file`
 * the first time one of them is, by the same deserializer, which is what makes
 * them refer to the objects already loaded.
 *
 * @param {Buffer} head
 * @param {string} file - Where the field's values are stored
 * @param {string} field
 * @returns {unknown}
 */
const joinResult = (head, file, field) => {
  const offset = head.length - LENGTH_BYTES;
  const length = head.readUInt32LE();

  // Room for the values, which stays untouched until they are read
  const buffer = Buffer.allocUnsafe(offset + length);

  head.copy(buffer, 0, LENGTH_BYTES);

  const deserializer = new DefaultDeserializer(buffer);

  deserializer.readHeader();

  const result = deserializer.readValue();

  const loadValues = lazy(() => {
    try {
      const descriptor = openSync(file);

      try {
        if (readSync(descriptor, buffer, offset, length, 0) !== length) {
          throw new Error('It is shorter than expected');
        }
      } finally {
        closeSync(descriptor);
      }

      return deserializer.readValue();
    } catch (cause) {
      throw new Error(`Cannot read ${file}; delete it and build again`, {
        cause,
      });
    }
  });

  for (const [index, holder] of holdersOf(result, field).entries()) {
    /**
     * Replaces the accessor with a value, the loaded one unless it is set.
     *
     * @param {unknown} value
     * @returns {unknown} `value`
     */
    const settle = value => {
      Object.defineProperty(holder, field, {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });

      return value;
    };

    // Redefined in place, so the field keeps its place among the keys
    Object.defineProperty(holder, field, {
      /** @returns {unknown} */
      get: () => settle(loadValues()[index]),
      set: settle,
      enumerable: true,
      configurable: true,
    });
  }

  return result;
};

/**
 * Opens the directory a generator's results are stored in, one file per key.
 * A file is written under another name and then renamed, so one that exists
 * is complete, even after an interrupted build.
 *
 * With `field`, that field of a result (or of each of its elements) is stored
 * in a second file, and only loaded when it is first read. Until then the
 * result costs what its other fields do.
 *
 * @param {string} directory
 * @param {string} [field]
 */
export const openResults = async (directory, field) => {
  const stored = new Set(await readdir(directory).catch(() => []));

  /** @type {Set<string>} Files of the results this build uses */
  const used = new Set();

  let created;

  /**
   * @param {string} name
   * @param {Buffer} data
   */
  const write = async (name, data) => {
    const temporary = join(directory, `${randomUUID()}.tmp`);

    await writeFile(temporary, data);
    await rename(temporary, join(directory, name));
  };

  return {
    /**
     * Marks a key as used by this build.
     *
     * @param {string} key
     * @returns {boolean} Whether a result is stored under it
     */
    claim(key) {
      used.add(key);

      if (field) {
        used.add(key + BODY_SUFFIX);
      }

      return stored.has(key) && (!field || stored.has(key + BODY_SUFFIX));
    },

    /**
     * Loads the result stored under a key.
     *
     * @param {string} key
     * @returns {Promise<{ result: unknown } | undefined>} Nothing when it
     * can't be read, so that it is made again
     */
    async load(key) {
      const file = join(directory, key);

      try {
        const data = await readFile(file);

        return {
          result: field
            ? joinResult(data, file + BODY_SUFFIX, field)
            : deserialize(data),
        };
      } catch {
        return undefined;
      }
    },

    /**
     * Stores a result under a key.
     *
     * @param {string} key
     * @param {unknown} result
     */
    async save(key, result) {
      await (created ??= mkdir(directory, { recursive: true }));

      if (!field) {
        return write(key, serialize(result));
      }

      const { head, body } = splitResult(result, field);

      // The body first, so a result that can be loaded has one
      await write(key + BODY_SUFFIX, body);
      await write(key, head);
    },

    /**
     * Removes the files this build did not use, including those an
     * interrupted build left.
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
