'use strict';

import { rmSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { hashDirectory } from '@doc-kit/core/incremental/hash.mjs';
import { DISABLED_SECTION } from '@doc-kit/core/incremental/section.mjs';
import { listRecursively } from '@doc-kit/core/incremental/snapshot.mjs';
import logger from '@doc-kit/core/logger/index.mjs';
import { createChannel } from '@doc-kit/core/utils/channel.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { lazy } from '@doc-kit/core/utils/misc.mjs';

import { resolveBundler } from './bundlers/index.mjs';
import { createPageCompiler } from './utils/compile.mjs';
import { copyStaticAssets, listStaticAssets } from './utils/copying.mjs';
import createProgramBuilder from './utils/generate.mjs';
import { pageFileName } from './utils/processing.mjs';
import { createPageWriter } from './utils/render.mjs';

const htmlLogger = logger.child('html');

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
  const { bundle } = await import('./utils/bundle.mjs');

  const { buildLibraryProgram, buildPageProgram, clientProgram } =
    createProgramBuilder();

  const modulesDir = join(outDir, 'pages');
  await mkdir(modulesDir);

  // Adapters expect an empty directory, and `outDir` holds the pages
  const libraryDir = join(outDir, 'library');

  // Loaded the first time something is compiled or bundled
  const loadBundler = lazy(() => resolveBundler(config.bundler));

  // What another bundler reads isn't known, and what it makes of a page can
  // change while the page doesn't. Its bundles are always built, and its pages
  // always compiled, to compare the results
  const reusable = incremental.enabled && !config.bundler;

  const compiler = createPageCompiler({
    modulesDir,
    loadBundler,
    buildPageProgram,
    incremental,
    deferred: reusable,
  });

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
        key: compiler.sourceOf,
        /** @param {import('./types').PageTask} task */
        files: task => pageFileName(task.data),
      });

      if (stale.length > 0) {
        await compiler.compileDeferred(stale.map(({ data }) => data.api));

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
    const bundling = bundle({
      heads,
      config,
      libraryDir,
      library: buildLibraryProgram(),
      client: clientProgram,
      loadBundler,
      incremental,
      reusable,
    });

    writing = bundling.then(async assets => {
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

        const task = await compiler.prepare(item);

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
