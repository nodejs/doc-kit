'use strict';

// Bump whenever the shape of what is stored changes
export const SCHEMA = 1;

// Inside the output directory. Holds the manifest and each generator's
// stored results
export const STATE_DIRECTORY = '.doc-kit';
export const MANIFEST_FILE = 'manifest.json';

// What the last run was asked to build and the files it read and wrote
export const RUN_FILE = 'run.json';

// Environment variables that can change an output: Node.js's mode, and the
// ones Vite exposes to the components
export const ENVIRONMENT = /^(?:NODE_ENV$|VITE_)/;

// Hex characters kept from each sha256 digest (128 bits)
export const KEY_LENGTH = 32;

// Global configuration keys that hold paths, excluded from every salt
export const SALT_CONFIG_OMIT = ['input', 'ignore', 'output', 'pathsToCopy'];
