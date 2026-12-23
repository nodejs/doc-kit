'use strict';

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { readEnvironment } from '@doc-kit/core/incremental/snapshot.mjs';
import logger from '@doc-kit/core/logger/index.mjs';

import { LIBRARY_MODULE } from '../constants.mjs';
import { createBundleCache } from './bundleCache.mjs';
import { createVirtualImports } from './config.mjs';

const htmlLogger = logger.child('html');

/**
 * Builds the component library and the client assets.
 *
 * @param {import('../types').BundleOptions} options
 * @param {Record<string, string>} serverImports - The library's in-memory modules
 * @returns {Promise<import('../types').Bundles>}
 */
const buildBundles = async (options, serverImports) => {
  const { heads, config, libraryDir, library, client, reusable } = options;

  const bundler = await options.loadBundler();
  const inputs = reusable ? new Set() : undefined;

  const libraryURL = await bundler.buildServer({
    entry: library,
    virtualImports: serverImports,
    outDir: libraryDir,
    config,
    inputs,
  });

  htmlLogger.debug('Built the component library');

  const assets = await bundler.buildClient({
    entry: client,
    virtualImports: createVirtualImports(heads, config.virtualImports, false),
    config,
    inputs,
  });

  htmlLogger.debug('Built the client assets', assets);

  return {
    inputs: [...(inputs ?? [])],
    assets,
    libraryPath: relative(libraryDir, fileURLToPath(libraryURL)),
  };
};

/**
 * Builds the bundles, or restores the previous build's while nothing they were
 * built from changed, and lets the pages import the library.
 *
 * @param {import('../types').BundleOptions} options
 * @returns {Promise<import('../types').ClientAssets>}
 */
export const bundle = async options => {
  const { heads, config, libraryDir, library, client } = options;
  const { incremental, reusable } = options;

  await mkdir(libraryDir);

  const serverImports = createVirtualImports(
    heads,
    config.virtualImports,
    true
  );

  let cache;

  if (reusable) {
    const key = incremental.digest(
      library,
      client,
      serverImports,
      config,
      readEnvironment()
    );

    cache = createBundleCache(config.output, key);
  }

  let bundles = await cache?.restore(libraryDir);

  if (!bundles) {
    bundles = await buildBundles(options, serverImports);

    await cache?.store(libraryDir, bundles);
  }

  incremental.track(...bundles.inputs);

  const libraryURL = pathToFileURL(join(libraryDir, bundles.libraryPath)).href;

  await writeFile(
    join(dirname(libraryDir), LIBRARY_MODULE),
    `export * from ${JSON.stringify(libraryURL)};\n`
  );

  return bundles.assets;
};
