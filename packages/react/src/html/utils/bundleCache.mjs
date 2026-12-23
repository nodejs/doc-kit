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
 * Creates the cache of the last built component library and client assets. A
 * build is only good while every file the bundler read, and every client file it
 * wrote, is as it was.
 *
 * @param {string} output - The output directory
 * @param {string} key - A hash of what the bundler is asked to build
 * @returns {import('../types').BundleCache}
 */
export const createBundleCache = (output, key) => {
  const directory = join(output, STATE_DIRECTORY, 'html-bundle');
  const library = join(directory, 'library');
  const record = join(directory, 'bundle.json');

  const started = Date.now();

  return {
    /** @type {import('../types').BundleCache['restore']} */
    async restore(libraryDir) {
      try {
        const content = await readFile(record, 'utf-8');
        const { key: previousKey, files, ...bundles } = JSON.parse(content);

        if (previousKey !== key || !isUnchanged(files)) {
          return undefined;
        }

        await cp(library, libraryDir, { recursive: true });

        return bundles;
      } catch {
        return undefined;
      }
    },

    /** @type {import('../types').BundleCache['store']} */
    async store(libraryDir, bundles) {
      // The record goes first and comes back last, so an interrupted build
      // leaves none
      await rm(directory, { recursive: true, force: true });

      if (isModifiedSince(bundles.inputs, started)) {
        return;
      }

      const files = takeSnapshot([
        ...bundles.inputs,
        ...bundles.assets.emitted.map(file => join(output, file)),
        ...listInstallMarkers(process.cwd(), import.meta.dirname),
      ]);

      await mkdir(directory, { recursive: true });
      await cp(libraryDir, library, { recursive: true });
      await writeFile(record, JSON.stringify({ ...bundles, key, files }));
    },
  };
};
