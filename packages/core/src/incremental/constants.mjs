// Inside the output directory
export const STATE_DIRECTORY = '.doc-kit';
export const MANIFEST_FILE = 'manifest.json';

// Not hashed into the keys, as they don't affect a result
export const IGNORED_CONFIG = ['input', 'ignore', 'output', 'pathsToCopy'];

// Hex characters kept from each digest (128 bits)
export const HASH_LENGTH = 32;

export const LOCKFILES = [
  'pnpm-lock.yaml',
  'package-lock.json',
  'yarn.lock',
  'bun.lock',
];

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
