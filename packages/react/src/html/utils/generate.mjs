import { resolve } from 'node:path';

import getConfig from '@doc-kit/core/utils/configuration/index.mjs';

import { ELEMENTS, JSX_IMPORTS, THEME_ISLANDS } from '../constants.mjs';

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
 * Creates the builders of the programs that get bundled.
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
   * The server-side component library: every component a page may render, the
   * JSX runtime its code is given, and what renders it. Bundled once, so the
   * components are compiled once rather than once per page.
   *
   * @returns {string} The library's source.
   */
  const buildLibraryProgram = () =>
    [
      ...componentImports.map(({ name, source, isDefaultExport }) =>
        createImportDeclaration(name, source, isDefaultExport)
      ),
      `export const components = { ${[
        ...componentImports.map(({ name }) => name),
        ...Object.entries(ELEMENTS).map(([tag, name]) => `${tag}: ${name}`),
      ].join(', ')} };`,
      `export { islands } from ${quote(resolve(import.meta.dirname, '../ui/islands/withIsland.jsx'))};`,
      `export { default as renderPage } from ${quote(resolve(import.meta.dirname, '../ui/renderPage.mjs'))};`,
      'export { Fragment, jsx, jsxs } from "preact/jsx-runtime";',
    ].join('\n');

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

  return { buildLibraryProgram, buildClientProgram };
};
