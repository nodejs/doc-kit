import { resolve } from 'node:path';

/**
 * @typedef {Object} JSXImportConfig
 * @property {string} name - The name of the component to be imported.
 * @property {string} source - The path to the component's source file or package.
 * @property {boolean} [isDefaultExport=true] - Indicates if it's a default export (true) or named export (false). Defaults to true if not specified.
 */

/**
 * An object containing mappings for various JSX components to their import paths.
 */
export const JSX_IMPORTS = {
  Layout: {
    name: 'Layout',
    source: '#theme/Layout',
  },
  CodeBox: {
    name: 'CodeBox',
    source: '#theme/CodeBox',
  },
  CodeTabs: {
    name: 'CodeTabs',
    source: '#theme/CodeTabs',
  },
  DocumentationIndex: {
    name: 'DocumentationIndex',
    source: resolve(import.meta.dirname, './ui/components/DocumentationIndex'),
  },
  StaticMarkup: {
    name: 'StaticMarkup',
    source: resolve(import.meta.dirname, './ui/components/StaticMarkup'),
  },
  MDXTooltip: {
    name: 'MDXTooltip',
    isDefaultExport: false,
    source: '@node-core/ui-components/MDX/Tooltip',
  },
  MDXTooltipContent: {
    name: 'MDXTooltipContent',
    isDefaultExport: false,
    source: '@node-core/ui-components/MDX/Tooltip',
  },
  MDXTooltipTrigger: {
    name: 'MDXTooltipTrigger',
    isDefaultExport: false,
    source: '@node-core/ui-components/MDX/Tooltip',
  },
  ChangeHistory: {
    name: 'ChangeHistory',
    source: resolve(import.meta.dirname, './ui/components/ChangeHistory'),
  },
  AlertBox: {
    name: 'AlertBox',
    source: '@node-core/ui-components/Common/AlertBox',
  },
  Badge: {
    name: 'Badge',
    source: '@node-core/ui-components/Common/Badge',
  },
  Blockquote: {
    name: 'Blockquote',
    source: '@node-core/ui-components/Common/Blockquote',
  },
  DataTag: {
    name: 'DataTag',
    source: '@node-core/ui-components/Common/DataTag',
  },
  Signature: {
    name: 'Signature',
    source: '@node-core/ui-components/Common/Signature',
  },
  SignatureItem: {
    name: 'SignatureItem',
    source: resolve(import.meta.dirname, './ui/components/SignatureItem'),
  },
  ArrowUpRightIcon: {
    name: 'ArrowUpRightIcon',
    source: '@heroicons/react/24/solid/ArrowUpRightIcon',
  },
};

// The components of plain elements, by tag
export const ELEMENTS = {
  blockquote: JSX_IMPORTS.Blockquote.name,
  pre: JSX_IMPORTS.CodeBox.name,
};

/**
 * The interactive components of the default layout, by island name. The client
 * only has those that the theme in use renders.
 */
export const THEME_ISLANDS = {
  Banner: resolve(import.meta.dirname, './ui/components/Banner'),
  ThemeToggle: resolve(import.meta.dirname, './ui/components/ThemeToggle'),
  SearchBox: resolve(import.meta.dirname, './ui/components/SearchBox'),
  SideBar: '#theme/Sidebar',
};

/**
 * Matches the target of a generator that writes a page's JSON.
 */
export const JSON_TARGET = /(^|\/)json(-all)?$/;

/**
 * Fonts to preload, by the name of their source file. The bundler hashes them
 * like any other asset, so the files it emits are looked up by these names.
 */
export const FONTS = [
  'open-sans-latin-wght-normal.woff2',
  'open-sans-latin-wght-italic.woff2',
  'ibm-plex-mono-latin-400-normal.woff2',
];

/**
 * The environment variables that size the thread pools of Vite's native
 * bundler, read when they start: rolldown's runtime, and the Rayon pool
 * rolldown and lightningcss share.
 * @see https://rolldown.rs/guide/troubleshooting
 */
export const BUNDLER_THREAD_VARIABLES = [
  'ROLLDOWN_WORKER_THREADS',
  'RAYON_NUM_THREADS',
];
