import { rmSync, watch } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, matchesGlob, resolve, sep } from 'node:path';

import {
  loadGenerators,
  resolveGeneratorSpecifier,
} from '#generators/loader.mjs';
import { resolvePipeline } from '#generators/pipeline.mjs';
import { createIncrementalStore } from '#incremental/index.mjs';
import { stampOf } from '#incremental/manifest.mjs';
import logger from '#logger/index.mjs';
import { globParent } from '#utils/glob.mjs';

import createGenerator from '../generators.mjs';
import { IGNORED_FILES, REBUILD_DELAY } from './constants.mjs';
import { createDevServer } from './server.mjs';

const devLogger = logger.child('dev');

/**
 * Calls back with each file that changes in the project, or in the directories
 * of its source files.
 *
 * @param {{ input: Array<string>, output: string, signal?: AbortSignal }} options
 * @param {(file: string) => void} onChange - Given its absolute path
 */
const watchFiles = ({ input, output, signal }, onChange) => {
  const ignored = join(resolve(output), sep);

  // The stamps of the files that changed. A change can be reported repeatedly
  const stamps = new Map();

  /** @param {string} file */
  const report = async file => {
    const stamp = await stampOf(file);

    if (stamps.get(file) !== stamp) {
      stamps.set(file, stamp);
      onChange(file);
    }
  };

  // The sources are watched even in a directory that the project's ignores
  const directories = ['.', ...input.map(globParent)].map(path =>
    resolve(path)
  );

  for (const directory of new Set(directories)) {
    watch(
      directory,
      {
        recursive: true,
        signal,
        ignore: [
          IGNORED_FILES,
          /** @param {string} name */
          name => join(directory, name, sep).startsWith(ignored),
        ],
      },
      (_, name) => void report(join(directory, name ?? ''))
    );
  }
};

/**
 * Serves the first target that has a `dev` function, and builds again whenever
 * a file changes. Each build reuses what the ones before it made, which is only
 * kept for the session, as the generators can change between two.
 *
 * @param {import('#utils/configuration/types').Configuration} configuration
 * @param {import('./types').ListenOptions} options
 */
export const startDev = async (configuration, options) => {
  const specifiers = configuration.target.map(resolveGeneratorSpecifier);
  const generators = await loadGenerators(specifiers);
  const { targets, inputOf } = resolvePipeline(specifiers, generators);

  const target = targets.find(specifier => generators.get(specifier).dev);

  if (!target) {
    throw new Error('`doc-kit dev` needs a target it can serve, like `html`');
  }

  const directory = await mkdtemp(join(tmpdir(), 'doc-kit-dev-'));

  process.once('exit', () =>
    rmSync(directory, { recursive: true, force: true })
  );

  const generator = generators.get(target);
  const site = await generator.dev({ directory });
  const server = createDevServer(site);

  generators.set(target, { ...generator, generate: site.update });

  const { runPipeline } = createGenerator();

  /** Builds what changed since the last time. */
  const build = async () => {
    try {
      await runPipeline(
        { ...configuration, discardResults: true },
        {
          generators,
          targets: [target],
          inputOf,
          store: createIncrementalStore({ enabled: true, directory }),
        }
      );

      server.refresh();
    } catch (error) {
      devLogger.error(error);
      server.refresh(error);
    }
  };

  // The generator reading the source files
  let reader = target;

  while (inputOf.get(reader)) {
    reader = inputOf.get(reader);
  }

  const { input, ignore = [] } = configuration[generators.get(reader).name];

  /**
   * @param {string} file
   * @returns {(pattern: string) => boolean}
   */
  const matches = file => pattern => matchesGlob(file, resolve(pattern));

  let building;
  let timer;

  // Started before the first build, so nothing changed during it is missed
  watchFiles(
    { input, output: configuration.global.output, signal: options.signal },
    file => {
      if (!input.some(matches(file)) || ignore.some(matches(file))) {
        site.invalidate();
      }

      clearTimeout(timer);

      timer = setTimeout(() => {
        building = building.then(build);
      }, REBUILD_DELAY);
    }
  );

  building = build();
  await building;

  devLogger.info(`Serving at ${await server.listen(options)} (Ctrl+C to stop)`);
};
