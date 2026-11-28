'use strict';

import { stat } from 'node:fs/promises';
import { join } from 'node:path';

import { readJSON, writeJSON } from '#utils/file.mjs';

import { MANIFEST_FILE, STATE_DIRECTORY } from './constants.mjs';

/**
 * @param {string} output
 * @returns {string}
 */
export const manifestPath = output =>
  join(output, STATE_DIRECTORY, MANIFEST_FILE);

/**
 * Identifies a file's current content by its size and modification time.
 *
 * @param {string} path
 * @returns {Promise<string>} Empty when it isn't a file
 */
export const stampOf = async path => {
  const stats = await stat(path).catch(() => undefined);

  return stats?.isFile() ? `${stats.size}:${stats.mtimeMs}` : '';
};

/**
 * Reads a manifest. One that is missing or unreadable counts as empty, so
 * everything is built again.
 *
 * @param {string} output
 * @returns {Promise<import('./types').Manifest>}
 */
export const loadManifest = output =>
  readJSON(manifestPath(output)).catch(() => ({}));

/**
 * @param {string} output
 * @param {import('./types').Manifest} manifest
 */
export const saveManifest = (output, manifest) =>
  writeJSON(manifestPath(output), manifest);
