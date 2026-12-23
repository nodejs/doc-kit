'use strict';

import { globSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

// Written by every install, so they stand for the packages in `node_modules`
const INSTALL_MARKERS = [
  '.modules.yaml',
  '.package-lock.json',
  '.yarn-state.yml',
];

/**
 * @param {string} path
 * @returns {string | null} The path's size and modification time, or `null`
 * when it doesn't exist
 */
const stamp = path => {
  const stats = statSync(path, { throwIfNoEntry: false });

  return stats ? `${stats.size}:${stats.mtimeMs}` : null;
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
  ...globSync('**/*', { cwd: path }).map(entry => resolve(path, entry)),
];

/**
 * Lists the files package managers write on every install, for the working
 * directory and each directory above it.
 *
 * @returns {Array<string>}
 */
export const listInstallMarkers = () => {
  const markers = [];

  let directory = process.cwd();
  let parent = dirname(directory);

  for (;;) {
    for (const marker of INSTALL_MARKERS) {
      markers.push(join(directory, 'node_modules', marker));
    }

    if (parent === directory) {
      return markers;
    }

    directory = parent;
    parent = dirname(directory);
  }
};
