/**
 * Creates a lazy-initialized function that caches the result of the first invocation.
 * @template {(...args: any[]) => any} T
 * @param {T} fn - The function to be lazily executed
 * @returns {T} A wrapper function that lazily executes fn and caches its result
 */
export const lazy = fn =>
  (
    c =>
    (...args) =>
      (c ??= fn(...args))
  )();

/**
 * Creates a function that keeps what `fn` returns, by its first argument, the
 * owner, and by a key made of the others. An owner's results are released along
 * with it, and there is no other limit, so only use it where few keys repeat.
 *
 * Every call with the same key gets the same value, so it must not be mutated.
 *
 * @template {WeakKey} O
 * @template {any[]} A
 * @template T
 * @param {(owner: O, ...args: A) => T} fn - The function to memoize
 * @param {(...args: A) => unknown} [toKey] - Makes the key, the JSON of the arguments by default
 * @returns {(owner: O, ...args: A) => T}
 */
export const memoize = (fn, toKey = (...args) => JSON.stringify(args)) => {
  const owners = new WeakMap();

  return (owner, ...args) => {
    if (!owners.has(owner)) {
      owners.set(owner, new Map());
    }

    const results = owners.get(owner);
    const key = toKey(...args);

    if (!results.has(key)) {
      results.set(key, fn(owner, ...args));
    }

    return results.get(key);
  };
};

/**
 * Checks if a value is a plain JavaScript object.
 * @param {*} value - The value to check
 * @returns {boolean} True if the value is a plain object, false otherwise
 */
export const isPlainObject = value => {
  if (value === null || typeof value !== 'object') {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

/**
 * Checks if a value is an async generator/iterable.
 * @param {unknown} obj - Value to check
 * @returns {obj is AsyncGenerator} True if the value is an async iterable
 */
export const isAsyncIterable = obj =>
  obj !== null &&
  typeof obj === 'object' &&
  typeof obj[Symbol.asyncIterator] === 'function';

/**
 * Returns a shallow copy of `obj` without the specified keys.
 * @param {Record<string, any>} obj
 * @param {string[]} keys - Keys to exclude
 * @returns {Record<string, any>}
 */
export const omitKeys = (obj, keys = []) =>
  Object.fromEntries(
    Object.entries(obj).filter(([key]) => !keys.includes(key))
  );

/**
 * Recursively merges plain objects from left to right.
 * @template T
 * @param {...T} objects - Any number of objects to merge
 * @returns {T} A new object containing the deep merge of all provided objects
 */
export const deepMerge = (...objects) =>
  objects.reduce((result, source) => {
    for (const [key, sourceValue] of Object.entries(source)) {
      if (sourceValue === undefined) {
        continue;
      }

      const targetValue = result[key];

      if (isPlainObject(sourceValue)) {
        result[key] = deepMerge(
          isPlainObject(targetValue) ? targetValue : {},
          sourceValue
        );
      } else {
        result[key] = Array.isArray(sourceValue)
          ? sourceValue.slice()
          : sourceValue;
      }
    }

    return result;
  }, {});
