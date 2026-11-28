'use strict';

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

import { isPlainObject } from '#utils/misc.mjs';

import { MANIFEST_FILE, SCHEMA, STATE_DIRECTORY } from './constants.mjs';

/**
 * @param {string} output
 * @returns {string}
 */
export const manifestPath = output =>
  join(resolve(output), STATE_DIRECTORY, MANIFEST_FILE);

/**
 * Describes a file as it is now, to tell later whether it is still the one a
 * build left.
 *
 * @param {string} path
 * @returns {Promise<string | undefined>} Nothing when it isn't a file
 */
export const stampOf = async path => {
  const stats = await stat(path).catch(() => undefined);

  return stats?.isFile() ? `${stats.size}:${stats.mtimeMs}` : undefined;
};

/**
 * Whether a recorded file is inside the output directory. Files listed in the
 * manifest can be deleted, so it must not list anything else.
 *
 * @param {string} output
 * @param {string} file
 * @returns {boolean}
 */
const isInside = (output, file) => {
  const path = relative(output, resolve(output, file));

  return path !== '' && !isAbsolute(path) && path.split(sep)[0] !== '..';
};

/**
 * @param {string} output
 * @param {unknown} manifest
 * @returns {string | undefined} Why the manifest cannot be used
 */
const validate = (output, manifest) => {
  if (manifest?.schema !== SCHEMA) {
    return `has schema ${manifest?.schema}, expected ${SCHEMA}`;
  }

  const wellFormed =
    isPlainObject(manifest.generators) &&
    Object.values(manifest.generators).every(
      outputs =>
        isPlainObject(outputs) &&
        Object.values(outputs).every(
          files =>
            isPlainObject(files) &&
            Object.entries(files).every(
              ([file, stamp]) =>
                isInside(output, file) && typeof stamp === 'string'
            )
        )
    );

  return wellFormed ? undefined : 'is malformed';
};

/**
 * Reads a manifest. An unusable one is returned empty, with a `reason`.
 *
 * @param {string} output
 * @returns {Promise<{ manifest: import('./types').Manifest, reason?: string }>}
 */
export const loadManifest = async output => {
  const path = manifestPath(output);
  const empty = { schema: SCHEMA, generators: {} };

  let manifest;

  try {
    const content = await readFile(path, 'utf-8');

    manifest = JSON.parse(content);
  } catch (error) {
    return {
      manifest: empty,
      reason:
        error.code === 'ENOENT'
          ? `no manifest at ${path}`
          : `${path} cannot be read (${error.message})`,
    };
  }

  const invalid = validate(resolve(output), manifest);

  return invalid
    ? { manifest: empty, reason: `${path} ${invalid}` }
    : { manifest };
};

/**
 * Writes a manifest under another name, then renames it, so it is never half
 * written.
 *
 * @param {string} output
 * @param {import('./types').Manifest} manifest
 */
export const saveManifest = async (output, manifest) => {
  const path = manifestPath(output);
  const temporary = join(dirname(path), `${randomUUID()}.tmp`);

  await mkdir(dirname(path), { recursive: true });
  await writeFile(temporary, JSON.stringify(manifest));
  await rename(temporary, path);
};
