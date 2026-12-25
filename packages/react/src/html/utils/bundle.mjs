'use strict';

import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { hashDirectory } from '@doc-kit/core/incremental/hash.mjs';
import logger from '@doc-kit/core/logger/index.mjs';

import { LIBRARY_MODULE } from '../constants.mjs';
import { createVirtualImports } from './config.mjs';

const htmlLogger = logger.child('html');

/**
 * Builds the component library, for the pages to import, and the client
 * assets.
 *
 * @param {import('../types').BundleOptions} options
 * @returns {Promise<import('../types').Bundles>}
 */
export const bundle = async ({
  heads,
  config,
  outDir,
  library,
  client,
  bundler,
}) => {
  const libraryDir = join(outDir, 'library');

  await mkdir(libraryDir);

  const libraryURL = await bundler.buildServer({
    entry: library,
    virtualImports: createVirtualImports(heads, config.virtualImports, true),
    outDir: libraryDir,
    config,
  });

  await writeFile(
    join(outDir, LIBRARY_MODULE),
    `export * from ${JSON.stringify(libraryURL)};\n`
  );

  htmlLogger.debug('Built the component library');

  const assets = await bundler.buildClient({
    entry: client,
    virtualImports: createVirtualImports(heads, config.virtualImports, false),
    config,
  });

  htmlLogger.debug('Built the client assets', assets);

  const digest = await hashDirectory(libraryDir);

  return { assets, digest };
};
