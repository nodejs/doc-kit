'use strict';

import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { LIBRARY_MODULE } from '../constants.mjs';
import { moduleFileName } from './generate.mjs';

/**
 * Creates the compiler of the pages' programs, which writes them to disk for
 * the workers to import.
 *
 * @param {object} options
 * @param {string} options.modulesDir - Where the programs are written
 * @param {() => Promise<import('../types').WebBundler>} options.loadBundler
 * @param {(page: import('../types').Page, librarySource: string) => string} options.buildPageProgram
 * @param {import('@doc-kit/core/incremental/types').IncrementalSection} options.incremental
 * @param {boolean} options.deferred - Whether to only compile the pages that turn out to be stale
 */
export const createPageCompiler = ({
  modulesDir,
  loadBundler,
  buildPageProgram,
  incremental,
  deferred,
}) => {
  /**
   * A hash of each page's source, by `api`, so the source itself can be freed.
   * A composed page's covers its parts', which come before it.
   *
   * @type {Map<string, string>}
   */
  const sources = new Map();

  /**
   * The pages not compiled yet, by `api`.
   *
   * @type {Map<string, import('../types').Page>}
   */
  const uncompiled = new Map();

  /**
   * Compiles a page's program to disk.
   *
   * @param {import('../types').Page} page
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

  /**
   * Compiles the pages that were put off, and the parts they import.
   *
   * @param {Array<string>} apis
   * @returns {Promise<void>}
   */
  const compileDeferred = async apis => {
    const pages = apis
      .map(api => uncompiled.get(api))
      .filter(page => page !== undefined);

    // Before anything is awaited, so a part several pages share isn't
    // compiled twice
    for (const { data } of pages) {
      uncompiled.delete(data.api);
    }

    await Promise.all(
      pages.flatMap(page => [compile(page), compileDeferred(page.parts ?? [])])
    );
  };

  return {
    compileDeferred,

    /**
     * Compiles a page, or puts it off, and describes it for the workers.
     *
     * @param {import('../types').Page} page
     * @returns {Promise<import('../types').PageTask>}
     */
    async prepare(page) {
      const { data, headings, readingTime } = page;

      let code;

      if (deferred) {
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

      const file = join(modulesDir, moduleFileName(data.api));

      return {
        moduleURL: pathToFileURL(file).href,
        data,
        headings,
        readingTime,
      };
    },

    /**
     * What a page is rendered from, for its key.
     *
     * @param {import('../types').PageTask} task
     * @returns {string}
     */
    sourceOf: ({ data }) => sources.get(data.api),
  };
};
