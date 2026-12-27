import { rmSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { DISABLED_SECTION } from '@doc-kit/core/incremental/constants.mjs';
import { hashDirectory } from '@doc-kit/core/incremental/hash.mjs';
import logger from '@doc-kit/core/logger/index.mjs';
import { createChannel } from '@doc-kit/core/utils/channel.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';

import { resolveBundler } from './bundlers/index.mjs';
import { copyStaticAssets } from './utils/copying.mjs';
import createProgramBuilder from './utils/generate.mjs';
import { pageFileName } from './utils/processing.mjs';
import { createPageWriter } from './utils/render.mjs';

const htmlLogger = logger.child('html');

/**
 * Main generation function: turns the pages' content into the static site.
 *
 * Receives `jsx-ast`'s output as `{ data, headings, readingTime, content }`
 * items, `content` being each page's code, and a `{ manifest }` of every
 * page's head. The site is then built in pieces that are each as small as they
 * can be:
 *
 * 1. Once the manifest arrives, the component library is bundled once, for the
 * server, and the client assets once; every page loads the same ones.
 * 2. The code of each page is written to a temporary
 * directory, so this thread can let go of it.
 * 3. The worker pool renders, templates, minifies and writes the pages, one in
 * memory per worker. A composed page (with `parts`, which come before it)
 * renders their code, so nothing is built twice.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function generate(
  input,
  worker,
  { incremental = DISABLED_SECTION } = {}
) {
  const config = getConfig('html');

  const template = await readFile(config.templatePath, 'utf8');

  // The built library and the pages' code live here until every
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
 * Bundles the component library and the client assets once the manifest
 * arrives, and has the worker pool render the pages from `outDir`.
 *
 * @param {Parameters<import('./types').Generator['generate']>[0]} input
 * @param {object} options
 * @param {ParallelWorker} [options.worker] - Without it, pages are rendered on this thread
 * @param {string} options.outDir - Where the library and the pages' code are written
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

  const bundler = await resolveBundler(config.bundler);
  const { buildLibraryProgram, buildClientProgram } = createProgramBuilder();

  const pagesDir = join(outDir, 'pages');
  await mkdir(pagesDir);

  // Adapters expect an empty directory, and `outDir` holds the pages
  const libraryDir = join(outDir, 'library');

  /**
   * A hash of each page, by `api`. A composed page's covers its parts', which
   * come before it.
   *
   * @type {Map<string, string>}
   */
  const sources = new Map();

  // The files each page's code is in, by `api`
  const files = new Map();

  /**
   * Writes a page's code, and describes the page for the workers.
   *
   * @param {import('./types').Page} page
   * @returns {Promise<import('./types').PageTask>}
   */
  const describe = async page => {
    const { data, headings, readingTime, parts = [] } = page;

    if ('content' in page) {
      const file = join(pagesDir, `${data.api}.js`);

      await writeFile(file, page.content);
      files.set(data.api, [file]);
    } else {
      files.set(
        data.api,
        parts.flatMap(api => files.get(api))
      );
    }

    sources.set(
      data.api,
      incremental.digest(page, ...parts.map(api => sources.get(api)))
    );

    return {
      files: files.get(data.api),
      data,
      headings,
      readingTime,
    };
  };

  /**
   * Bundles the component library and the client assets.
   *
   * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} heads - Every page's metadata, in the site's order
   * @returns {Promise<Pick<import('./types').RenderOptions, 'libraryURL' | 'assets'>>}
   */
  const bundle = async heads => {
    await mkdir(libraryDir);

    const libraryURL = await bundler.buildServer({
      entry: buildLibraryProgram(),
      virtualImports: await createVirtualImports(
        heads,
        config.virtualImports,
        true
      ),
      outDir: libraryDir,
      config,
    });

    htmlLogger.debug('Built the component library');

    const { islands } = await import(libraryURL);

    const assets = await bundler.buildClient({
      entry: buildClientProgram(islands),
      virtualImports: await createVirtualImports(
        heads,
        config.virtualImports,
        false
      ),
      config,
    });

    htmlLogger.debug('Built the client assets', assets);

    return { libraryURL, assets };
  };

  // The pages, rendered once the bundles are built
  const rendering = createChannel();

  /**
   * @param {AsyncIterable<Array<import('./types').PageTask>>} batches
   * @yields {Array<import('./types').PageTask>} Each batch's pages to render
   */
  async function* stalePages(batches) {
    for await (const tasks of batches) {
      const stale = incremental.partition(tasks, {
        /** @param {import('./types').PageTask} task */
        key: task => sources.get(task.data.api),
        /** @param {import('./types').PageTask} task */
        files: task => pageFileName(task.data),
      });

      if (stale.length > 0) {
        yield stale;
      }
    }
  }

  let writing;

  /**
   * Starts bundling, then rendering the pages.
   *
   * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} heads - Every page's metadata
   */
  const startWriting = heads => {
    writing = bundle(heads).then(async ({ libraryURL, assets }) => {
      // The library covers the components, their dependencies and the list of
      // pages
      await incremental.salt(async () => [
        await hashDirectory(libraryDir),
        assets,
        template,
      ]);

      incremental.record('client', ...(assets.emitted ?? []));

      return createPageWriter(worker)(stalePages(rendering), {
        template,
        assets,
        libraryURL,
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
   * Hands each page over to be rendered as it arrives. Its own function, so
   * nothing holds the pages once it returns.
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

        const task = await describe(item);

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

    htmlLogger.debug(`Received ${compiled.length} pages`);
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
