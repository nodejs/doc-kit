import { resolve } from 'node:path';

import getConfig from '@doc-kit/core/utils/configuration/index.mjs';

import {
  JSX_IMPORTS,
  JSX_PRAGMA,
  JSX_PRAGMA_FRAG,
  THEME_ISLANDS,
} from '../constants.mjs';

/**
 * Normalizes a `components` config entry into the `JSXImportConfig` shape.
 * Accepts either the full descriptor or the `Tag: 'source'` string shorthand.
 *
 * @param {[string, import('../constants.mjs').JSXImportConfig | string]} entry
 * @returns {import('../constants.mjs').JSXImportConfig}
 */
const normalizeComponent = ([tag, value]) =>
  typeof value === 'string'
    ? { name: tag, source: value }
    : { name: tag, isDefaultExport: true, ...value };

/**
 * Quotes a module source for an import/export statement: a JavaScript string
 * literal, with the backslashes of Windows paths and any quotes escaped.
 *
 * @param {string} source
 */
const quote = source =>
  `"${source.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;

/**
 * Creates an ES Module `import` statement as a string, based on parameters.
 *
 * @param {string|null} importName - The identifier to import.
 * @param {string} source - The module path.
 * @param {boolean} [useDefault=true] - Whether to use default import (true) or named import (false).
 * @returns {string} The generated import statement.
 */
const createImportDeclaration = (importName, source, useDefault = true) => {
  // Side-effect-only import (e.g., CSS files)
  if (!importName) {
    return `import ${quote(source)};`;
  }

  // Default import: import Name from "source"
  if (useDefault) {
    return `import ${importName} from ${quote(source)};`;
  }

  // Named import: import { Name } from "source"
  return `import { ${importName} } from ${quote(source)};`;
};

/**
 * Creates an ES Module re-export statement as a string.
 *
 * @param {import('../constants.mjs').JSXImportConfig} component
 * @returns {string}
 */
const createExportDeclaration = ({ name, source, isDefaultExport = true }) =>
  isDefaultExport
    ? `export { default as ${name} } from ${quote(source)};`
    : `export { ${name} } from ${quote(source)};`;

/**
 * The names a page's program imports from the component library besides the
 * components it renders: the JSX runtime, the layout, and the renderer.
 */
const RUNTIME_IMPORTS = [
  `h as ${JSX_PRAGMA}`,
  `Fragment as ${JSX_PRAGMA_FRAG}`,
  JSX_IMPORTS.Layout.name,
  'renderToStringAsync',
];

/**
 * Factory function that creates the page programs.
 */
export default () => {
  // User-configured components (for JSX-in-MDX), merged with the built-ins.
  const { components, stylesheets } = getConfig('html');

  // A configured component replaces the built-in one of the same name.
  const componentImports = Object.entries({
    ...JSX_IMPORTS,
    ...components,
  }).map(normalizeComponent);

  /**
   * The server-side component library: one module re-exporting every
   * component a page may render, Preact's JSX runtime, and the renderer. The
   * bundler builds it once; every page program imports from the result, so the
   * components are compiled once rather than once per page.
   *
   * @returns {string} The library's source.
   */
  const buildLibraryProgram = () =>
    [
      ...componentImports.map(createExportDeclaration),
      createExportDeclaration({
        name: 'islands',
        source: resolve(import.meta.dirname, '../ui/islands/withIsland.jsx'),
        isDefaultExport: false,
      }),
      'export { h, Fragment } from "preact";',
      'export { renderToStringAsync } from "preact-render-to-string";',
    ].join('\n');

  /**
   * Builds a page's server program: a module exporting the page's `content`
   * (a function returning the JSX fragment, so each render gets fresh
   * elements) and a default export rendering the page inside the layout with
   * the props it is given. The program carries no data of its own — the
   * metadata, table of contents and reading time reach it as those props at
   * render time — only code.
   *
   * A composed page has no content of its own: it imports its parts'
   * `content`, so their JSX is never rebuilt. Each part renders through an
   * element of its own, which, unlike a fragment, doesn't hold on to what it
   * renders, so a part's elements can go once it's rendered.
   *
   * @param {import('../types').Page} page
   * @param {string} librarySource - Where the page imports the component library from.
   * @returns {string} The program, as JSX.
   */
  const buildPageProgram = (page, librarySource) => {
    const { imports, declarations, content } =
      'parts' in page
        ? {
            imports: page.parts.map(
              (api, index) =>
                `import { content as content${index} } from ${quote(`./${moduleFileName(api)}`)};`
            ),
            declarations: [
              'const ComposedPartContent = ({ part }) => part();',
              'const ComposedPart = ({ part }) => <ComposedPartContent part={part} />;',
            ],
            content: `<>${page.parts.map((_, index) => `<ComposedPart part={content${index}} />`).join('')}</>`,
          }
        : { imports: [], declarations: [], content: page.content };

    // Import only the components the page actually renders. A composed page
    // renders none of its own (its parts import theirs), and scanning it would
    // take its wrappers for configured components of the same name
    let used = [];

    if (!('parts' in page)) {
      used = componentImports
        .filter(({ name }) => content.includes(`<${name}`))
        .map(({ name }) => name)
        .filter(name => name !== JSX_IMPORTS.Layout.name);
    }

    return [
      `import { ${[...RUNTIME_IMPORTS, ...used].join(', ')} } from ${quote(librarySource)};`,
      ...imports,
      ...declarations,
      `export const content = () => ${content};`,
      `export default props => renderToStringAsync(<${JSX_IMPORTS.Layout.name} {...props}>{content()}</${JSX_IMPORTS.Layout.name}>);`,
    ].join('\n');
  };

  /**
   * Builds the client entry, shared verbatim by every page.
   *
   * @param {Set<string>} islands - The names of the islands in the library
   * @returns {string} The entry's source.
   */
  const buildClientProgram = islands =>
    [
      createImportDeclaration(
        null,
        resolve(import.meta.dirname, '../ui/index.css')
      ),

      // Project stylesheets are bundled after the built-in one, so their rules
      // and custom properties (e.g. `--color-brand-*`) win.
      ...stylesheets.map(stylesheet =>
        createImportDeclaration(null, resolve(stylesheet))
      ),

      createImportDeclaration(
        'registerIslands, unmountIslands, hydrated',
        resolve(import.meta.dirname, '../ui/islands/runtime.mjs'),
        false
      ),

      createImportDeclaration(
        'startRouter',
        resolve(import.meta.dirname, '../ui/router.mjs'),
        false
      ),

      // Static components are registered too: importing them is what puts their
      // styles in the site's stylesheet. A configured component replaces the
      // theme's island of its name
      `registerIslands({${[
        ...Object.entries(THEME_ISLANDS)
          .filter(([name]) => islands.has(name))
          .map(normalizeComponent),
        ...componentImports,
      ]
        .map(
          ({ name, source }) =>
            `${JSON.stringify(name)}: () => import(${JSON.stringify(source)})`
        )
        .join(', ')}});`,

      // Navigations between pages swap the page in place, so the islands of the
      // page being left have to be unmounted rather than simply dropped
      'startRouter({ unmount: unmountIslands, islands: hydrated });',
    ].join('\n');

  return { buildLibraryProgram, buildPageProgram, buildClientProgram };
};

/**
 * The file a page's compiled program is written to, next to the others, so a
 * composed page can import its parts by relative path.
 *
 * @param {string} api
 */
export const moduleFileName = api => `${api}.mjs`;
