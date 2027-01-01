import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { hashDirectory } from '@doc-kit/core/incremental/hash.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';

import { resolveBundler } from './bundlers/index.mjs';
import { createVirtualImports } from './utils/config.mjs';
import { copyStaticAssets } from './utils/copying.mjs';
import createProgramBuilder from './utils/generate.mjs';
import { pageFileName } from './utils/processing.mjs';
import { renderDocument } from './utils/render.mjs';

/**
 * Creates the site for `doc-kit dev`. It is bundled and rendered as `generate`
 * does, except that it is only bundled again when that can change it, and that
 * pages are only rendered once they are requested.
 *
 * @type {import('@doc-kit/core/dev/types').CreateDevSite}
 */
export const createSite = async ({ directory }) => {
  const output = join(directory, 'client');

  const config = Object.assign(getConfig('html'), {
    output,
    // Pages would load their scripts from the published site, and link to it
    useAbsoluteURLs: false,
    // The search index and the JSON come from targets that aren't run
    showSearchBox: false,
    showJSONLink: false,
  });

  const bundler = await resolveBundler(config.bundler);
  const { buildLibraryProgram, buildClientProgram } = createProgramBuilder();

  /** @type {Map<string, import('./types').Page>} By `api` */
  let pages;

  // The library's in-memory modules, which hold the list of pages
  let virtualImports;

  /** @type {ReturnType<typeof bundle>} */
  let bundled;

  let imported;

  /**
   * Bundles the component library and the client, next to the static assets.
   *
   * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} manifest
   * @param {Awaited<ReturnType<typeof createVirtualImports>>} serverImports
   */
  const bundle = async (manifest, serverImports) => {
    const outDir = await mkdtemp(join(directory, 'library-'));

    const url = await bundler.buildServer({
      entry: buildLibraryProgram(),
      virtualImports: serverImports,
      outDir,
      config,
    });

    const hash = await hashDirectory(outDir);

    // Node.js never lets go of a module, so it is only imported if it differs
    if (imported?.hash !== hash) {
      imported = { hash, library: await import(url) };
    }

    const { library } = imported;

    await rm(output, { recursive: true, force: true });
    await mkdir(output);

    const assets = await bundler.buildClient({
      entry: buildClientProgram(library.islands),
      virtualImports: await createVirtualImports(
        manifest,
        config.virtualImports,
        false
      ),
      config,
    });

    await copyStaticAssets(config);

    return { library, assets };
  };

  /**
   * @param {import('./types').Page} page
   * @returns {Array<string>} Its code, after that of each of its parts
   */
  const getCodes = ({ parts = [], content = [] }) =>
    parts.flatMap(api => getCodes(pages.get(api))).concat(content);

  return {
    output,

    /** @param {Parameters<import('./types').Generator['generate']>[0]} input */
    async update(input) {
      const chunks = await Array.fromAsync(input);
      const items = chunks.flat();

      const { manifest } = items.find(item => 'manifest' in item);

      pages = new Map(
        items.filter(item => 'data' in item).map(page => [page.data.api, page])
      );

      const updated = await createVirtualImports(
        manifest,
        config.virtualImports,
        true
      );

      // Most edits leave the list of pages, and so the bundles, as they were
      if (!isDeepStrictEqual(updated, virtualImports)) {
        virtualImports = updated;
        bundled = bundle(manifest, updated);
      }

      try {
        await bundled;
      } catch (error) {
        // Tried again whatever changes next, as what fixes it may not be watched
        virtualImports = undefined;

        throw error;
      }
    },

    /** Has the next update bundle the site again. */
    invalidate() {
      virtualImports = undefined;
    },

    /** @param {string} path */
    async render(path) {
      // Hosts serve pages without their extension, too
      const names = [path, `${path}.html`, `${path}index.html`];

      const found = [...pages.values()].find(({ data }) =>
        names.includes(pageFileName(data))
      );
      const page = found ?? pages.get('404');

      if (!page) {
        return undefined;
      }

      const { library, assets } = await bundled;
      const template = await readFile(config.templatePath, 'utf8');

      return {
        status: found ? 200 : 404,
        html: await renderDocument(page, getCodes(page), {
          library,
          template,
          assets,
        }),
      };
    },
  };
};
