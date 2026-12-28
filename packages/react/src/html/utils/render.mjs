import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import logger from '@doc-kit/core/logger/index.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { omitKeys } from '@doc-kit/core/utils/misc.mjs';

import { pageFileName, populatePage } from './processing.mjs';

const renderLogger = logger.child('html');

/**
 * Evaluates a page's code, renders it, and places it in the template, naming
 * the page if that fails.
 *
 * @param {Pick<import('../types').PageTask, 'data' | 'headings' | 'readingTime'>} page
 * @param {Array<string>} codes - Its code, or that of each of its parts
 * @param {Omit<import('../types').RenderOptions, 'libraryURL'> & { library: Record<string, any> }} options
 * @returns {Promise<string>}
 */
export const renderDocument = async (
  { data, headings, readingTime },
  codes,
  { library, template, assets }
) => {
  const { components, renderPage, ...runtime } = library;

  // The metadata is the head without the node children
  const metadata = omitKeys(data, [
    'content',
    'heading',
    'stability',
    'changes',
  ]);

  try {
    const contents = [];

    for (const code of codes) {
      // eslint-disable-next-line typescript/no-implied-eval -- satteri's output, freed after use, unlike a module
      const evaluate = new Function(code);

      contents.push(evaluate(runtime).default);
    }

    const dehydrated = await renderPage(contents, components, {
      metadata,
      headings,
      readingTime,
    });

    return populatePage({ template, data, dehydrated, assets });
  } catch (error) {
    throw new Error(`Could not render "${data.api}": ${error.message}`, {
      cause: error,
    });
  }
};

/**
 * Renders and writes a chunk of pages. This is the `html` generator's worker
 * entry point.
 *
 * Each page is code on disk (see `compilePage`): it is evaluated, rendered to
 * HTML with its layout props, placed in the template, minified when configured,
 * and written to the output directory — one page at a time, and nothing comes
 * back but the file name. A worker therefore holds
 * one page at once, plus the component library it imported the first time, and
 * the whole run's memory scales with the largest page rather than with the
 * site.
 *
 * @param {Array<import('../types').PageTask>} tasks
 * @param {import('../types').RenderOptions} options
 * @returns {Promise<Array<string>>} The written file names
 */
export const processChunk = async (tasks, { template, assets, libraryURL }) => {
  const config = getConfig('html');

  const library = await import(libraryURL);

  const written = [];

  for (const task of tasks) {
    const codes = await Promise.all(
      task.files.map(file => readFile(file, 'utf8'))
    );

    let html = await renderDocument(task, codes, {
      library,
      template,
      assets,
    });

    if (config.minify) {
      // Loaded only when enabled: the minifier is ~30MB of WASM
      const { minify } = await import('@swc/html-wasm');

      ({ code: html } = await minify(html));
    }

    const fileName = pageFileName(task.data);
    const path = join(config.output, fileName);

    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, html);

    written.push(fileName);
  }

  return written;
};

/**
 * Renders each batch of pages on the calling thread, as it arrives.
 *
 * @param {AsyncIterable<Array<import('../types').PageTask>>} batches
 * @param {import('../types').RenderOptions} extra
 * @yields {Array<string>} Each batch's written file names
 */
async function* renderOnThisThread(batches, extra) {
  for await (const tasks of batches) {
    yield await processChunk(tasks, extra);
  }
}

/**
 * Creates the page writer: it spreads the pages across the worker pool as they
 * arrive, in batches, and waits for every one to be written. Without a pool —
 * the generator was called directly rather than by the orchestrator — the
 * pages are rendered on the calling thread instead.
 *
 * @param {ParallelWorker} [worker]
 * @returns {(batches: AsyncIterable<Array<import('../types').PageTask>>, extra: import('../types').RenderOptions) => Promise<void>}
 */
export const createPageWriter = worker => async (batches, extra) => {
  const chunks = worker
    ? worker.stream(batches, extra)
    : renderOnThisThread(batches, extra);

  let count = 0;

  for await (const chunk of chunks) {
    count += chunk.length;

    renderLogger.debug(`Wrote ${count} pages`);
  }
};
