'use strict';

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import logger from '@doc-kit/core/logger/index.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { omitKeys } from '@doc-kit/core/utils/misc.mjs';

import { pageFileName, populatePage } from './processing.mjs';
import { classTokenStyles } from './token-styles.mjs';

const renderLogger = logger.child('html');

/**
 * Renders and writes a chunk of pages. This is the `html` generator's worker
 * entry point.
 *
 * Each page is a compiled program on disk (see `buildPageProgram`): it is
 * imported, rendered to HTML with its layout props, placed in the template,
 * minified when configured, and written to the output directory — one page at
 * a time, and nothing comes back but the file name. A worker therefore holds
 * one page at once, plus the component library it imported the first time, and
 * the whole run's memory scales with the largest page rather than with the
 * site.
 *
 * @param {Array<import('../types').PageTask>} tasks
 * @param {Array<number>} indices - The tasks to process
 * @param {{ template: string, assets: import('../types').ClientAssets }} extra
 * @returns {Promise<Array<string>>} The written file names
 */
export const processChunk = async (tasks, indices, { template, assets }) => {
  const config = getConfig('html');

  const written = [];

  for (const index of indices) {
    const { moduleURL, data, headings, readingTime } = tasks[index];

    const { default: render } = await import(moduleURL);

    // The metadata is the head without the node children
    const metadata = omitKeys(data, [
      'content',
      'heading',
      'stability',
      'changes',
    ]);

    let html = populatePage({
      template,
      data,
      dehydrated: classTokenStyles(
        await render({ metadata, headings, readingTime })
      ),
      assets,
    });

    if (config.minify) {
      // Loaded only when enabled: the minifier is ~30MB of WASM
      const { minifyHTML } =
        await import('@doc-kit/core/utils/html-minifier.mjs');

      html = await minifyHTML(html);
    }

    const fileName = pageFileName(data);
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
 * @param {{ template: string, assets: import('../types').ClientAssets }} extra
 * @yields {Array<string>} Each batch's written file names
 */
async function* renderOnThisThread(batches, extra) {
  for await (const tasks of batches) {
    const written = await processChunk(tasks, [...tasks.keys()], extra);

    yield written;
  }
}

/**
 * Creates the page writer: it spreads the pages across the worker pool as they
 * arrive, in batches, and waits for every one to be written. Without a pool —
 * the generator was called directly rather than by the orchestrator — the
 * pages are rendered on the calling thread instead.
 *
 * @param {ParallelWorker} [worker]
 * @returns {(batches: AsyncIterable<Array<import('../types').PageTask>>, extra: { template: string, assets: import('../types').ClientAssets }) => Promise<void>}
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
