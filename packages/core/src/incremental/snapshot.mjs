'use strict';

import { readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

import { ENVIRONMENT } from './constants.mjs';

// Written by every install, so they stand for the packages in `node_modules`
const INSTALL_MARKERS = [
  '.modules.yaml',
  '.package-lock.json',
  '.yarn-state.yml',
];

/**
 * Describes a path's current state. The change time also moves when a file is
 * replaced by one with an older modification time, such as a package's.
 *
 * @param {string} path
 * @returns {string | null} `null` when the path doesn't exist
 */
const stamp = path => {
  const stats = statSync(path, { throwIfNoEntry: false });

  return stats ? `${stats.size}:${stats.ctimeMs}` : null;
};

/**
 * Lists everything under a directory, hidden files included.
 *
 * @param {string} path
 * @returns {Array<import('node:fs').Dirent>} Nothing when the path isn't a
 * directory
 */
const readEntries = path =>
  statSync(path, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(path, { recursive: true, withFileTypes: true })
    : [];

/**
 * @param {string} directory
 * @returns {Array<string>} The directory and each one above it
 */
const listAncestors = directory => {
  const parent = dirname(directory);

  return parent === directory
    ? [directory]
    : [directory, ...listAncestors(parent)];
};

/**
 * Records the state of files and directories. A directory's changes when an
 * entry is added to it or removed from it.
 *
 * @param {Iterable<string>} paths
 * @returns {import('./types').Snapshot}
 */
export const takeSnapshot = paths =>
  Object.fromEntries(Array.from(new Set(paths), path => [path, stamp(path)]));

/**
 * Whether every path is still as it was recorded.
 *
 * @param {import('./types').Snapshot} snapshot
 * @returns {boolean}
 */
export const isUnchanged = snapshot =>
  Object.entries(snapshot).every(([path, state]) => stamp(path) === state);

/**
 * Whether any of the paths changed after a point in time. A build that read
 * them since then can't tell which version it read.
 *
 * @param {Iterable<string>} paths
 * @param {number} time - In milliseconds since the epoch
 * @returns {boolean}
 */
export const isModifiedSince = (paths, time) =>
  Array.from(paths).some(
    path => statSync(path, { throwIfNoEntry: false })?.mtimeMs >= time
  );

/**
 * Lists a path and, for a directory, everything under it.
 *
 * @param {string} path
 * @returns {Array<string>}
 */
export const listRecursively = path => [
  resolve(path),
  ...readEntries(path).map(entry => resolve(entry.parentPath, entry.name)),
];

/**
 * Lists the files under a directory.
 *
 * @param {string} directory
 * @returns {Array<string>}
 */
export const listFiles = directory =>
  readEntries(directory)
    .filter(entry => entry.isFile())
    .map(entry => resolve(entry.parentPath, entry.name));

/**
 * Lists the files package managers write on every install, for directories
 * and each directory above them.
 *
 * @param {...string} directories
 * @returns {Array<string>}
 */
export const listInstallMarkers = (...directories) =>
  directories
    .flatMap(listAncestors)
    .flatMap(directory =>
      INSTALL_MARKERS.map(marker => join(directory, 'node_modules', marker))
    );

/**
 * Reads the environment variables that can change an output.
 *
 * @returns {Array<[string, string]>}
 */
export const readEnvironment = () =>
  Object.entries(process.env)
    .filter(([name]) => ENVIRONMENT.test(name))
    .sort();
