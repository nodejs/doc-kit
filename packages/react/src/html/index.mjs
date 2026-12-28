import { join } from 'node:path';

import {
  array,
  boolean,
  object,
  record,
  strictObject,
  string,
} from '@doc-kit/core/utils/validation.mjs';
import * as v from 'valibot';

import { JSON_TARGET } from './constants.mjs';
import { generate } from './generate.mjs';
import { processChunk } from './utils/render.mjs';
import {
  attributes,
  bundler,
  components,
  navbar,
  sidebar,
} from './validation.mjs';

/**
 * Web generator - transforms the pages' JSX into a complete static site.
 *
 * This generator takes the `jsx-ast` output and produces:
 * - Server-side rendered HTML pages
 * - Client-side JavaScript with code splitting
 * - Bundled CSS styles
 *
 * The configured bundler builds the component library and the client assets
 * once each; the pages are compiled, rendered, templated, minified and written
 * one at a time by the worker pool as they arrive, so memory scales with the
 * largest page rather than with the site. A composed page, such as Node.js's
 * `all.html` (see its `html-all` generator), is assembled from its parts'
 * compiled content instead of being built again.
 *
 * This terminal generator writes to the output directory and does not return
 * an in-memory copy.
 */
export default /** @satisfies {import('./types').Generator} */ ({
  name: 'html',

  description: 'Generates HTML/CSS/JS bundles from JSX AST entries',

  dependsOn: '@doc-kit/generator-react/jsx-ast',

  streamsInput: true,

  /** The search box and JSON links show by default when their data is built. */
  configuration: ({ target = [] }) =>
    object({
      templatePath: string(join(import.meta.dirname, 'template.html')),
      title: string('{project} {version} Documentation'),
      useAbsoluteURLs: boolean(false),
      pageURL: string('{baseURL}{path}.html'),
      editURL: v.nullish(v.string()),
      remoteConfigUrl: v.nullish(v.string()),

      // By default, the search box is only shown when we are _also_ building
      // search data. `target` holds resolved import specifiers, so match on the
      // subpath rather than an exact name.
      showSearchBox: boolean(
        target.some(specifier => specifier.endsWith('orama-db'))
      ),

      // Likewise for the link to the page's JSON, which `json` writes, also when
      // `json-all` runs it.
      showJSONLink: boolean(
        target.some(specifier => JSON_TARGET.test(specifier))
      ),

      // No generator writes a page's Markdown: sites copy it with `pathsToCopy`.
      showMarkdownLink: boolean(false),

      // Project-specific document `<head>` contents. `meta` and `links` are
      // arrays of attribute bags (boolean `true` renders a valueless attribute,
      // e.g. `crossorigin`); `html` holds arbitrary raw markup as an escape
      // hatch. Structural/theme tags such as `og:type` are hardcoded in the
      // template instead.
      head: strictObject({
        meta: array(attributes, []),
        links: array(attributes, []),
        html: array(v.string(), []),
      }),

      // Extra stylesheets
      stylesheets: array(v.string(), []),

      imports: record(v.string(), {
        '#theme/Logo': join(import.meta.dirname, './ui/components/ProjectName'),
        '#theme/Navigation': join(
          import.meta.dirname,
          './ui/components/NavBar'
        ),
        '#theme/Sidebar': join(import.meta.dirname, './ui/components/SideBar'),
        '#theme/Metabar': join(import.meta.dirname, './ui/components/MetaBar'),
        '#theme/Footer': join(import.meta.dirname, './ui/components/NoOp'),
        '#theme/Layout': join(import.meta.dirname, './ui/components/Layout'),
        '#theme/CodeBox': join(import.meta.dirname, './ui/components/CodeBox'),
        '#theme/CodeTabs': join(
          import.meta.dirname,
          './ui/components/CodeTabs'
        ),
      }),
      virtualImports: record(v.string()),

      // Maps JSX tag names to component imports for JSX-in-MDX. Empty by default;
      // see the web generator README for the shape and shorthand.
      components,

      // The SideBar and NavBar navigation items
      // along with other navigational settings (e.g. showCrossLinks)
      navigation: strictObject({
        sidebar,
        navbar,
        // Whether or not to show the CrossLink component at the bottom of the
        // default layout.
        showCrossLinks: boolean(false),
      }),

      // When omitted, the Vite adapter is loaded lazily during generation.
      bundler,
    }),

  generate,

  // Rendering, templating, minifying and writing the pages scales with the
  // page count, so it is farmed out to the worker pool.
  processChunk,
});
