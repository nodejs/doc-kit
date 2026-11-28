'use strict';

import { statSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { STATE_DIRECTORY } from '@doc-kit/core/incremental/constants.mjs';
import { hashDirectory } from '@doc-kit/core/incremental/hash.mjs';
import logger from '@doc-kit/core/logger/index.mjs';

import { LIBRARY_MODULE } from '../constants.mjs';
import { createVirtualImports, describeEntry } from './config.mjs';

const htmlLogger = logger.child('html');

// Environment variables that can change a bundle: Node.js's mode, and the
// ones Vite exposes to the components
const ENVIRONMENT = /^(?:NODE_ENV$|VITE_)/;

// Written by every install, so they stand for the packages in `node_modules`
const INSTALL_MARKERS = [
  '.modules.yaml',
  '.package-lock.json',
  '.yarn-state.yml',
];

/**
 * @param {string} directory
 * @returns {Array<string>} The directory and each one above it
 */
const listAncestors = directory => {
  const parent = dirname(directory);

  return parent === directory
    ? [directory]
    : [directory, ...listAncestors(parent)];
};

/**
 * Lists the files package managers write on every install, for the working
 * directory, this package, and each directory above them. Installing changes
 * what an import resolves to without changing the files it resolved to before.
 *
 * @returns {Array<string>}
 */
const listInstallMarkers = () =>
  [process.cwd(), import.meta.dirname]
    .flatMap(listAncestors)
    .flatMap(directory =>
      INSTALL_MARKERS.map(marker => join(directory, 'node_modules', marker))
    );

/**
 * Describes each path as it is now. The change time also moves when a file is
 * replaced by one with an older modification time, such as a package's.
 *
 * @param {Iterable<string>} paths
 * @returns {Record<string, string | null>} `null` for a path that doesn't exist
 */
const snapshot = paths =>
  Object.fromEntries(
    Array.from(new Set(paths), path => {
      const stats = statSync(path, { throwIfNoEntry: false });

      return [path, stats ? `${stats.size}:${stats.ctimeMs}` : null];
    })
  );

/**
 * @param {Record<string, string | null>} [files] - A snapshot
 * @returns {boolean} Whether there is one, and every path is still as it was
 */
const isUnchanged = files => {
  if (!files) {
    return false;
  }

  const now = snapshot(Object.keys(files));

  return Object.keys(files).every(path => now[path] === files[path]);
};

/**
 * Builds the component library and the client assets.
 *
 * @param {import('../types').BundleOptions} options
 * @param {Record<'server' | 'client', Record<string, string>>} imports - Each bundle's in-memory modules
 * @param {string} libraryDir - Where to build the library
 * @returns {Promise<import('../types').Bundles>}
 */
const build = async (options, imports, libraryDir) => {
  const { config, library, client, reusable } = options;

  const bundler = await options.loadBundler();
  const inputs = reusable ? new Set() : undefined;

  // Before anything is read, so an edit during the build isn't missed
  const started = Date.now();

  await rm(libraryDir, { recursive: true, force: true });
  await mkdir(libraryDir, { recursive: true });

  const libraryURL = await bundler.buildServer({
    entry: library,
    virtualImports: imports.server,
    outDir: libraryDir,
    config,
    inputs,
  });

  htmlLogger.debug('Built the component library');

  const assets = await bundler.buildClient({
    entry: client,
    virtualImports: imports.client,
    config,
    inputs,
  });

  htmlLogger.debug('Built the client assets', assets);

  const files = snapshot([
    ...(inputs ?? []),
    ...(assets.emitted ?? []).map(file => join(config.output, file)),
    ...listInstallMarkers(),
  ]);

  const edited = [...(inputs ?? [])].some(
    file => statSync(file, { throwIfNoEntry: false })?.mtimeMs >= started
  );

  return {
    assets,
    libraryPath: relative(libraryDir, fileURLToPath(libraryURL)),
    // What every page depends on: the components, their dependencies and the
    // list of pages
    digest: await hashDirectory(libraryDir),
    // A file edited while it was being bundled is never trusted
    files: edited ? undefined : files,
  };
};

/**
 * Builds the component library and the client assets, or, in an incremental
 * build with the default bundler, uses the previous build's while everything
 * they were built from is the same: what the bundler was asked to build, every
 * file it read, and the client files it wrote.
 *
 * A new file that changes how an import resolves isn't noticed, short of a new
 * install.
 *
 * @param {import('../types').BundleOptions} options
 * @returns {Promise<Pick<import('../types').Bundles, 'assets' | 'digest'>>}
 */
export const bundle = async options => {
  const { heads, config, outDir, library, client, incremental, reusable } =
    options;

  const cacheDir = join(config.output, STATE_DIRECTORY, 'html-bundle');
  const recordPath = join(cacheDir, 'bundle.json');

  // The library is kept for the next build only when it can be used by it
  const libraryDir = reusable
    ? join(cacheDir, 'library')
    : join(outDir, 'library');

  /** @type {Partial<import('../types').BundleRecord>} */
  const previous = reusable
    ? await readFile(recordPath, 'utf-8').then(JSON.parse, () => ({}))
    : {};

  /** @type {Record<string, string>} Each listed page's description, by its key */
  const descriptions = {};

  /**
   * Describes a page for the documentation index. A page's key covers what
   * it is built from, so its description is only read from its content again
   * when that changes.
   *
   * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} entry
   * @returns {string}
   */
  const describe = entry => {
    const key = incremental.digest(entry);

    return (descriptions[key] =
      previous.descriptions?.[key] ?? describeEntry(entry));
  };

  const imports = Object.fromEntries(
    ['client', 'server'].map(target => [
      target,
      createVirtualImports(
        heads,
        config.virtualImports,
        target === 'server',
        reusable ? describe : undefined
      ),
    ])
  );

  const key = incremental.digest(
    library,
    client,
    imports,
    config,
    Object.entries(process.env)
      .filter(([name]) => ENVIRONMENT.test(name))
      .sort()
  );

  let bundles = previous;

  if (!reusable || previous.key !== key || !isUnchanged(previous.files)) {
    // The record goes first and comes back last, so an interrupted build
    // leaves none
    await rm(recordPath, { force: true });

    bundles = await build(options, imports, libraryDir);
  }

  if (reusable) {
    await writeFile(
      recordPath,
      JSON.stringify({ ...bundles, key, descriptions })
    );
  }

  const libraryURL = pathToFileURL(join(libraryDir, bundles.libraryPath)).href;

  await writeFile(
    join(outDir, LIBRARY_MODULE),
    `export * from ${JSON.stringify(libraryURL)};\n`
  );

  return bundles;
};
