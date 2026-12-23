'use strict';

import { globSync, readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

import { findFiles } from '#utils/glob.mjs';

import { RUN_FILE, SCHEMA, STATE_DIRECTORY } from './constants.mjs';
import { hash } from './hash.mjs';
import {
  isModifiedSince,
  isUnchanged,
  listInstallMarkers,
  takeSnapshot,
} from './snapshot.mjs';

/**
 * Whether a configuration holds values JSON leaves out, such as a bundler's
 * functions, so a change to them would go unnoticed.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
const isOpaque = value => {
  if (typeof value !== 'object' || value === null) {
    return typeof value === 'function';
  }

  return (
    value instanceof RegExp ||
    value instanceof Map ||
    value instanceof Set ||
    Object.values(value).some(isOpaque)
  );
};

/**
 * Hashes what a run is asked to build: its configuration and its input files.
 *
 * @param {import('../utils/configuration/types').Configuration} configuration
 * @returns {string}
 */
const fingerprint = configuration => {
  const files = Object.values(configuration)
    .filter(config => config?.input)
    .flatMap(({ input, ignore }) => findFiles(input, { ignore }));

  const contents = [...new Set(files)]
    .sort()
    .flatMap(file => [file, readFileSync(file)]);

  return hash(SCHEMA, process.version, configuration, ...contents);
};

/**
 * Lists the files in the output directories, without the incremental state.
 *
 * @param {import('../utils/configuration/types').Configuration} configuration
 * @returns {Array<string>}
 */
const listOutputs = configuration => {
  const directories = Object.values(configuration)
    .filter(config => config?.output)
    .map(({ output }) => resolve(output));

  return [...new Set(directories)].flatMap(directory => {
    const state = join(directory, STATE_DIRECTORY);

    return globSync('**/*', { cwd: directory, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => join(entry.parentPath, entry.name))
      .filter(file => !file.startsWith(state + sep));
  });
};

/**
 * Opens the record of the previous run, to tell whether this one has anything
 * to do before any generator is loaded.
 *
 * @param {import('../utils/configuration/types').Configuration} configuration
 * @returns {import('./types').Run | undefined} Nothing when the run can't be
 * skipped: its results are read, or its configuration can't be compared
 */
export const openRun = configuration => {
  const { experimentalIncremental, discardResults, global } = configuration;

  if (
    !experimentalIncremental ||
    !discardResults ||
    !global?.output ||
    isOpaque(configuration)
  ) {
    return undefined;
  }

  const path = join(resolve(global.output), STATE_DIRECTORY, RUN_FILE);

  // Taken before anything is read, so an edit during the build isn't missed
  const started = Date.now();
  const key = fingerprint(configuration);

  return {
    /** @type {import('./types').Run['isUpToDate']} */
    async isUpToDate() {
      try {
        const content = await readFile(path, 'utf-8');
        const previous = JSON.parse(content);

        return previous.key === key && isUnchanged(previous.files);
      } catch {
        return false;
      }
    },

    /** @type {import('./types').Run['save']} */
    async save(tracked) {
      const remote = tracked.some(file => /^https?:/i.test(file));

      if (remote || isModifiedSince(tracked, started)) {
        return;
      }

      const files = takeSnapshot([
        ...listOutputs(configuration),
        ...listInstallMarkers(),
        ...tracked,
      ]);

      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, JSON.stringify({ key, files }));
    },
  };
};
