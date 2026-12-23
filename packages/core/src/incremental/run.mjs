'use strict';

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SemVer } from 'semver';

import { getGeneratorModule } from '#generators/loader.mjs';
import { enforceArray } from '#utils/array.mjs';
import { findFiles } from '#utils/glob.mjs';
import { PLUGIN_LISTS } from '#utils/markdown/constants.mjs';
import { isPlainObject } from '#utils/misc.mjs';

import { RUN_FILE, SCHEMA, STATE_DIRECTORY } from './constants.mjs';
import { hash } from './hash.mjs';
import {
  isModifiedSince,
  isUnchanged,
  listFiles,
  listInstallMarkers,
  readEnvironment,
  takeSnapshot,
} from './snapshot.mjs';

/**
 * Whether JSON holds all of a configuration. It leaves out functions, and most
 * of what a class instance does, so a change to them would go unnoticed.
 *
 * @param {unknown} value
 * @returns {boolean}
 */
const isComparable = value => {
  if (typeof value !== 'object' || value === null) {
    return typeof value !== 'function';
  }

  if (Array.isArray(value) || isPlainObject(value) || value instanceof SemVer) {
    return Object.values(value).every(isComparable);
  }

  return value instanceof URL;
};

/**
 * Whether a module belongs to an installed package, which only changes with an
 * install. A local one, or anything it imports, can change at any time.
 *
 * @param {string} url
 * @returns {boolean}
 */
const isInstalled = url => url.includes('/node_modules/');

/**
 * Whether a generator only depends on what a run records.
 *
 * @param {GeneratorMetadata} generator
 * @param {import('../utils/configuration/types').Configuration} configuration
 * @returns {boolean}
 */
const isPredictable = (generator, configuration) => {
  const { name, incremental } = generator;
  const { markdown } = configuration[name] ?? {};

  const plugins = PLUGIN_LISTS.flatMap(list => markdown?.[list] ?? []).map(
    entry => enforceArray(entry)[0]
  );

  return (
    incremental?.pure === true &&
    [getGeneratorModule(generator), ...plugins].every(isInstalled)
  );
};

/**
 * Lists the input files of every generator.
 *
 * @param {import('../utils/configuration/types').Configuration} configuration
 * @returns {Array<string>}
 */
const listInputs = configuration => {
  const files = Object.values(configuration)
    .filter(config => config?.input)
    .flatMap(({ input, ignore }) => findFiles(input, { ignore }));

  return [...new Set(files)].sort();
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
    const state = join(directory, STATE_DIRECTORY) + sep;

    return listFiles(directory).filter(file => !file.startsWith(state));
  });
};

/**
 * Opens the record of the previous run, to tell whether this one has anything
 * to do before any generator starts.
 *
 * @param {import('../utils/configuration/types').Configuration} configuration
 * @param {Map<string, GeneratorMetadata>} generators - Every generator of the run
 * @returns {Promise<import('./types').Run | undefined>} Nothing when the run
 * can't be skipped: its results are read, or not all it depends on is known
 */
export const openRun = async (configuration, generators) => {
  const { experimentalIncremental, discardResults, global } = configuration;

  if (
    !experimentalIncremental ||
    !discardResults ||
    !global?.output ||
    !isComparable(configuration) ||
    !generators.values().every(entry => isPredictable(entry, configuration))
  ) {
    return undefined;
  }

  const path = join(resolve(global.output), STATE_DIRECTORY, RUN_FILE);

  // Taken before anything is read, so an edit during the build isn't missed
  const started = Date.now();

  const inputs = listInputs(configuration);
  const contents = await Promise.all(inputs.map(file => readFile(file)));

  const key = hash(
    SCHEMA,
    process.version,
    readEnvironment(),
    configuration,
    ...inputs.flatMap((file, index) => [file, contents[index]])
  );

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

      if (remote || isModifiedSince([...inputs, ...tracked], started)) {
        return;
      }

      const modules = Array.from(generators.values(), generator =>
        fileURLToPath(getGeneratorModule(generator))
      );

      const files = takeSnapshot([
        ...listOutputs(configuration),
        ...listInstallMarkers(process.cwd(), ...modules.map(dirname)),
        ...modules,
        ...tracked,
      ]);

      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, JSON.stringify({ key, files }));
    },
  };
};
