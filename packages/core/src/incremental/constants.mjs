'use strict';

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
