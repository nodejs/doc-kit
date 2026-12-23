'use strict';

import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { STATE_DIRECTORY } from '@doc-kit/core/incremental/constants.mjs';
import {
  isModifiedSince,
  isUnchanged,
  listInstallMarkers,
  takeSnapshot,
} from '@doc-kit/core/incremental/snapshot.mjs';

/**
 * Creates the cache of the last built component library and client assets. It
 * is only good while every file the bundler read, and every client file it
 * wrote, is as it was.
 *
 * @param {string} output - The output directory
 * @param {string} key - A hash of what the bundler is asked to build
 */
export const createBundleCache = (output, key) => {
  const directory = join(output, STATE_DIRECTORY, 'html-bundle');
  const library = join(directory, 'library');
  const record = join(directory, 'bundle.json');

  const started = Date.now();

  return {
    /**
     * Restores the library, if nothing changed since it was built.
     *
     * @param {string} libraryDir - Where to restore it
     * @returns {Promise<import('../types').CachedBundle | undefined>}
     */
    async restore(libraryDir) {
      try {
        const content = await readFile(record, 'utf-8');
        const bundle = JSON.parse(content);

        if (bundle.key !== key || !isUnchanged(bundle.files)) {
          return undefined;
        }

        await cp(library, libraryDir, { recursive: true });

        return bundle;
      } catch {
        return undefined;
      }
    },

    /**
     * Stores a library that was just built.
     *
     * @param {string} libraryDir - Where it was built
     * @param {Omit<import('../types').CachedBundle, 'key' | 'files'>} bundle
     */
    async store(libraryDir, bundle) {
      // The record goes first and comes back last, so an interrupted build
      // leaves none
      await rm(directory, { recursive: true, force: true });

      if (isModifiedSince(bundle.inputs, started)) {
        return;
      }

      const files = takeSnapshot([
        ...bundle.inputs,
        ...bundle.assets.emitted.map(file => join(output, file)),
        ...listInstallMarkers(),
      ]);

      await mkdir(directory, { recursive: true });
      await cp(libraryDir, library, { recursive: true });
      await writeFile(record, JSON.stringify({ ...bundle, key, files }));
    },
  };
};
