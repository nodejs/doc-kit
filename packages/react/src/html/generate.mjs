'use strict';

import { rmSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { hashDirectory } from '@doc-kit/core/incremental/hash.mjs';
import { DISABLED_SECTION } from '@doc-kit/core/incremental/section.mjs';
import { listRecursively } from '@doc-kit/core/incremental/snapshot.mjs';
import logger from '@doc-kit/core/logger/index.mjs';
import { createChannel } from '@doc-kit/core/utils/channel.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';

import { resolveBundler } from './bundlers/index.mjs';
import { createBundleCache } from './utils/bundleCache.mjs';
import { copyStaticAssets, listStaticAssets } from './utils/copying.mjs';
import createProgramBuilder, { moduleFileName } from './utils/generate.mjs';
import { pageFileName } from './utils/processing.mjs';
import { createPageWriter } from './utils/render.mjs';

const htmlLogger = logger.child('html');

// Pages are compiled before the library is built, so they import it from this
// module, next to their directory, which re-exports it once it is
const LIBRARY_MODULE = 'page-library.mjs';

/**
 * Main generation function: turns the pages' JSX into the static site.
 *
 * Receives `jsx-ast`'s output as `{ data, headings, readingTime, content }`
 * items, `content` being each page's JSX code, and a `{ manifest }` of every
 * page's head. The site is then built in pieces that are each as small as they
 * can be:
 *
 * 1. Each page's program is compiled (JSX to a plain module) and written to a
 * temporary directory as it arrives, so no page is held longer than that.
 * 2. Once the manifest arrives, the component library is bundled once, for the
 * server, and the client assets once; every page loads the same ones.
 * 3. A composed page (with `parts`, which come before it) imports their
 * compiled programs, so nothing is built twice.
 * 4. The worker pool imports, renders, templates, minifies and writes the
 * pages as they are compiled, one page in memory per worker.
 *
 * An incremental build only compiles and renders the pages that changed, once
 * the bundles are built, and reuses the bundles while the files they were
 * built from stay the same.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function generate(
  input,
  worker,
  { incremental = DISABLED_SECTION } = {}
) {
  const config = getConfig('html');

  const template = await readFile(config.templatePath, 'utf-8');

  if (incremental.enabled) {
    incremental.track(
      config.templatePath,
      ...listStaticAssets(config).flatMap(({ src }) => listRecursively(src))
    );
  }

  // The built library and the compiled page programs live here until every
  // page is written; the directory is removed afterwards
  const outDir = await mkdtemp(join(tmpdir(), 'doc-kit-html-'));

  /**
   * Removes the directory if another generator's failure ends the process
   * first.
   */
  const removeOnExit = () => rmSync(outDir, { recursive: true, force: true });

  process.once('exit', removeOnExit);

  try {
    const building = buildSite(input, {
      worker,
      outDir,
      config,
      template,
      incremental,
    });

    input = undefined;

    await building;
  } finally {
    process.off('exit', removeOnExit);

    await rm(outDir, { recursive: true, force: true });
  }

  await copyStaticAssets(config);
}

/**
 * Compiles each page's program into `outDir` as it arrives, bundles the
 * component library and the client assets once the manifest arrives, and has
 * the worker pool render the pages as they are compiled.
 *
 * @param {Parameters<import('./types').Generator['generate']>[0]} input
 * @param {object} options
 * @param {ParallelWorker} [options.worker] - Without it, pages are rendered on this thread
 * @param {string} options.outDir - Where the library and the programs are written
 * @param {import('./types').ResolvedWebConfiguration} options.config
 * @param {string} options.template - The page template
 * @param {import('@doc-kit/core/incremental/types').IncrementalSection} options.incremental
 * @returns {Promise<void>}
 */
const buildSite = async (input, options) => {
  // Not destructured in the parameters, so that clearing `input` below lets
  // go of it
  const { worker, outDir, config, template, incremental } = options;

  // Loaded here rather than with the generator, so the threads rendering
  // pages, which load this module too, never load what only this needs
  const { createVirtualImports } = await import('./utils/config.mjs');

  const { buildLibraryProgram, buildPageProgram, clientProgram } =
    createProgramBuilder();

  const modulesDir = join(outDir, 'pages');
  await mkdir(modulesDir);

  // Adapters expect an empty directory, and `outDir` holds the pages
  const libraryDir = join(outDir, 'library');

  /**
   * A hash of each compiled page's source, by `api`, so the source itself can
   * be freed. A composed page's covers its parts', which come before it
   *
   * @type {Map<string, string>}
   */
  const sources = new Map();

  let loadingBundler;

  /**
   * Loads the bundler the first time something is compiled or bundled.
   *
   * @returns {Promise<import('./types').WebBundler>}
   */
  const loadBundler = () => (loadingBundler ??= resolveBundler(config.bundler));

  /**
   * Compiles a page's program to disk.
   *
   * @param {import('./types').Page} page
   * @returns {Promise<string>} The compiled program
   */
  const compile = async page => {
    const { api } = page.data;

    const bundler = await loadBundler();
    const code = await bundler.compile(
      buildPageProgram(page, `../${LIBRARY_MODULE}`),
      `${api}.jsx`
    );

    await writeFile(join(modulesDir, moduleFileName(api)), code);

    return code;
  };

  // What another bundler reads isn't known, and what it makes of a page can
  // change while the page doesn't. Its bundles are always built, and its pages
  // always compiled, to compare the results
  const tracksInputs = incremental.enabled && !config.bundler;

  /**
   * The pages not compiled yet, by `api`.
   *
   * @type {Map<string, import('./types').Page>}
   */
  const uncompiled = new Map();

  /**
   * Compiles pages that were put off, and the parts they import.
   *
   * @param {Array<string>} apis
   */
  const compileLate = async apis => {
    const pages = [];

    for (const api of apis) {
      const page = uncompiled.get(api);

      if (page) {
        uncompiled.delete(api);
        pages.push(page);
      }
    }

    await Promise.all(
      pages.flatMap(page => [compile(page), compileLate(page.parts ?? [])])
    );
  };

  /**
   * Compiles a page, or puts it off until it turns out to be stale, and
   * describes it for the workers.
   *
   * @param {import('./types').Page} page
   * @returns {Promise<import('./types').PageTask>}
   */
  const prepare = async page => {
    const { data, headings, readingTime } = page;

    let code;

    if (tracksInputs) {
      uncompiled.set(data.api, page);
    } else {
      code = await compile(page);
    }

    sources.set(
      data.api,
      incremental.digest(
        page,
        code,
        ...(page.parts ?? []).map(api => sources.get(api))
      )
    );

    return {
      moduleURL: pathToFileURL(join(modulesDir, moduleFileName(data.api))).href,
      data,
      headings,
      readingTime,
    };
  };

  /**
   * Builds the component library and the client assets.
   *
   * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} heads - Every page's metadata, in the site's order
   * @param {Record<string, string>} serverImports - The library's in-memory modules
   * @returns {Promise<Omit<import('./types').CachedBundle, 'key' | 'files'>>}
   */
  const build = async (heads, serverImports) => {
    const bundler = await loadBundler();
    const inputs = tracksInputs ? new Set() : undefined;

    const libraryURL = await bundler.buildServer({
      entry: buildLibraryProgram(),
      virtualImports: serverImports,
      outDir: libraryDir,
      config,
      inputs,
    });

    htmlLogger.debug('Built the component library');

    const assets = await bundler.buildClient({
      entry: clientProgram,
      virtualImports: createVirtualImports(heads, config.virtualImports, false),
      config,
      inputs,
    });

    htmlLogger.debug('Built the client assets', assets);

    return {
      inputs: [...(inputs ?? [])],
      assets,
      entry: relative(libraryDir, fileURLToPath(libraryURL)),
    };
  };

  /**
   * Builds the bundles, or restores the previous build's while nothing they
   * were built from changed.
   *
   * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} heads - Every page's metadata, in the site's order
   * @returns {Promise<import('./types').ClientAssets>}
   */
  const bundle = async heads => {
    await mkdir(libraryDir);

    const serverImports = createVirtualImports(
      heads,
      config.virtualImports,
      true
    );

    let cache;

    if (tracksInputs) {
      const key = incremental.digest(
        buildLibraryProgram(),
        clientProgram,
        serverImports,
        config,
        process.env.NODE_ENV
      );

      cache = createBundleCache(config.output, key);
    }

    let built = await cache?.restore(libraryDir);

    if (!built) {
      built = await build(heads, serverImports);

      await cache?.store(libraryDir, built);
    }

    incremental.track(...built.inputs);

    const libraryURL = pathToFileURL(join(libraryDir, built.entry)).href;

    await writeFile(
      join(outDir, LIBRARY_MODULE),
      `export * from ${JSON.stringify(libraryURL)};\n`
    );

    return built.assets;
  };

  // The compiled pages, rendered once the bundles are built
  const rendering = createChannel();

  /**
   * Filters out the pages that haven't changed since the previous build.
   *
   * @param {AsyncIterable<Array<import('./types').PageTask>>} batches
   * @yields {Array<import('./types').PageTask>} Each batch's pages to render
   */
  async function* stalePages(batches) {
    for await (const tasks of batches) {
      const { stale } = incremental.partition(tasks, {
        /** @param {import('./types').PageTask} task */
        key: task => sources.get(task.data.api),
        /** @param {import('./types').PageTask} task */
        files: task => pageFileName(task.data),
      });

      if (stale.length > 0) {
        await compileLate(stale.map(({ data }) => data.api));

        yield stale;
      }
    }
  }

  let writing;

  /**
   * Starts bundling, then rendering the compiled pages.
   *
   * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} heads - Every page's metadata
   */
  const startWriting = heads => {
    writing = bundle(heads).then(async assets => {
      // What every page depends on. The built library covers the components,
      // their dependencies and the list of pages
      await incremental.salt(async () => [
        await hashDirectory(libraryDir),
        assets,
        template,
      ]);

      // Without `emitted`, only the files every page loads are tracked
      incremental.record(
        'client',
        ...(assets.emitted ?? [
          ...assets.scripts,
          ...assets.preloads,
          ...assets.stylesheets,
          ...(assets.fonts ?? []),
        ])
      );

      return createPageWriter(worker)(stalePages(rendering), {
        template,
        assets,
      });
    });

    // Awaited once every page is compiled
    writing.catch(() => {});
  };

  const compiled = [];

  // With one thread, rendering waits for every page to be compiled, and the
  // manifest is kept until then
  const writeWhileCompiling = getConfig().threads > 1;

  let manifest;

  /**
   * Compiles each page as it arrives, and hands it over to be rendered. Its
   * own function, so nothing holds the pages' code once it returns.
   *
   * @param {typeof input} pages
   */
  const compilePages = async pages => {
    for await (const items of pages) {
      const tasks = [];

      for (const item of items) {
        if ('manifest' in item) {
          if (writeWhileCompiling) {
            startWriting(item.manifest);
          } else {
            manifest = item.manifest;
          }

          continue;
        }

        const task = await prepare(item);

        compiled.push(task);
        tasks.push(task);
      }

      if (tasks.length > 0) {
        rendering.push(tasks);
      }
    }
  };

  try {
    const compiling = compilePages(input);

    input = undefined;

    await compiling;

    // With one thread, or without a manifest
    if (!writing) {
      startWriting(manifest ?? compiled.map(({ data }) => data));

      manifest = undefined;
    }

    htmlLogger.debug(`Compiled ${compiled.length} page programs`);
  } catch (error) {
    // Pages still waiting for a worker aren't written
    rendering.clear();

    throw error;
  } finally {
    rendering.end();

    // The bundler and the workers may still use `outDir`, removed after this
    await writing?.catch(() => {});
  }

  await writing;
};
