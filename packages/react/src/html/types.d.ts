import type { MetadataEntry } from '@doc-kit/core/generators/metadata/types';
import type { IncrementalSection } from '@doc-kit/core/incremental/types';
import type { GlobalConfiguration } from '@doc-kit/core/utils/configuration/types';
import type NavBar from '@node-core/ui-components/Containers/NavBar';
import type SideBar from '@node-core/ui-components/Containers/Sidebar';
import type { ComponentProps } from 'preact';

import type { PageCode } from '../jsx-ast/types';

// An attribute bag rendered into an HTML tag. `true` becomes a valueless
// attribute (e.g. `crossorigin`); `false`/`null`/`undefined` are omitted.
export type TagAttributes = Record<
  string,
  string | number | boolean | null | undefined
>;

// Describes how a JSX component is imported. Mirrors the `JSXImportConfig`
// JSDoc typedef in `constants.mjs`.
export type JSXImportConfig = {
  name: string;
  source: string;
  isDefaultExport?: boolean;
};

export type HeadConfig = {
  // `<meta>` tags, each an attribute bag (e.g. `{ name, content }`).
  meta: Array<TagAttributes>;
  // `<link>` tags, each an attribute bag (e.g. `{ rel, href, crossorigin }`).
  links: Array<TagAttributes>;
  // Arbitrary raw HTML appended to the document head.
  html: Array<string>;
};

export type ResolvedWebConfiguration = Configuration & GlobalConfiguration;

// A page assembled from other pages' content: `parts` lists the `api`s whose
// compiled programs it imports, in order. They come before it in the input.
export type ComposedPage = Omit<PageCode, 'content' | 'readingTime'> & {
  parts: Array<string>;
};

// What the generator turns into a page program.
export type Page = PageCode | ComposedPage;

// A compiled page program, ready for a worker to import and render, with the
// data the layout is rendered with.
export type PageTask = Pick<PageCode, 'data' | 'headings' | 'readingTime'> & {
  // `file:` URL of the compiled module.
  moduleURL: string;
};

// The client assets every page loads, as paths relative to the output root.
export type ClientAssets = {
  // Module scripts, in load order.
  scripts: Array<string>;
  // Chunks the scripts statically import, to preload.
  preloads: Array<string>;
  // Stylesheets.
  stylesheets: Array<string>;
  // Fonts to preload, so text does not wait on the stylesheet to request them.
  fonts?: Array<string>;
  // Every file the build wrote, so an incremental build can remove the ones a
  // later build doesn't write. Without it, only the files above are tracked.
  emitted?: Array<string>;
};

// The built component library and client assets
export type Bundles = {
  assets: ClientAssets;
  // The library's module, relative to its directory
  libraryPath: string;
  // A hash of the built library
  digest: string;
  // How every file the bundles depend on was when they were built, by path:
  // its size and change time, or `null` for one that doesn't exist
  // Missing when one of them was edited during the build
  files?: Record<string, string | null>;
};

// What an incremental build keeps of its bundles for the next one
export type BundleRecord = Bundles & {
  // A hash of what the bundler was asked to build
  key: string;
  // The description of each page in the documentation index, by the page's key
  descriptions: Record<string, string>;
};

export type BundleOptions = {
  // Every page's metadata, in the site's order
  heads: Array<MetadataEntry>;
  config: ResolvedWebConfiguration;
  // The generator's temporary directory
  outDir: string;
  // The sources of the component library and of the client entry
  library: string;
  client: string;
  loadBundler: () => Promise<WebBundler>;
  incremental: IncrementalSection;
  // Whether the previous build's bundles can be used
  reusable: boolean;
};

export type ServerBundleOptions = {
  // The component library's source: re-exports of every component, the JSX
  // runtime (`h`, `Fragment`) and `renderToStringAsync`.
  entry: string;
  // In-memory modules that the bundler must make available to the entry.
  virtualImports: Record<string, string>;
  // Where to write the built library.
  outDir: string;
  config: ResolvedWebConfiguration;
};

export type ClientBundleOptions = {
  // The client-side program every page loads, hydrating its server-rendered
  // markup.
  entry: string;
  // In-memory modules that the bundler must make available to the entry.
  virtualImports: Record<string, string>;
  config: ResolvedWebConfiguration;
};

export type WebBundler = {
  // Bundles the component library for Node and returns the `file:` URL of the
  // built module. Page programs import from it.
  buildServer(options: ServerBundleOptions): Promise<string>;
  // Turns one page program — a module using JSX — into plain JavaScript Node
  // can import. JSX must compile to calls of the `_jsx` and `_Fragment`
  // bindings the program imports (the classic runtime; see `JSX_PRAGMA`).
  compile(code: string, fileName: string): Promise<string>;
  // Bundles the client entry into `config.output` and returns the assets every
  // page must load.
  buildClient(options: ClientBundleOptions): Promise<ClientAssets>;
};

export type Configuration = {
  templatePath: string;
  title: string;
  useAbsoluteURLs: boolean;
  head: HeadConfig;
  // Paths to extra stylesheets
  stylesheets: Array<string>;
  imports: Record<string, string>;
  virtualImports: Record<string, string>;
  // Maps a JSX tag name to its import, enabling JSX-in-MDX. The string shorthand
  // `Tag: 'source'` expands to `{ name: Tag, source }`. Merged with the built-in
  // `JSX_IMPORTS`. Pair each entry with a matching `imports` alias to resolve the
  // `source` to a real module path.
  components: Record<string, JSXImportConfig | string>;
  // Sidebar groups and navigation-bar items. Both keys are optional; omitting
  // one keeps that component's default. Sidebar links are page paths resolved
  // per page (absolute URLs pass through); navigation-bar links are verbatim.
  navigation: {
    sidebar?: ComponentProps<typeof SideBar>['groups'];
    navbar?: ComponentProps<typeof NavBar>['navItems'];
    showCrossLinks?: boolean;
  };
  // Optional bundler adapter. When omitted, the Vite adapter is loaded lazily.
  bundler?: WebBundler;
};

export type Generator = GeneratorMetadata<
  Configuration,
  Generate<
    AsyncIterable<Array<PageCode | { manifest: Array<MetadataEntry> }>>,
    Promise<void>
  >,
  ProcessChunk<PageTask, string, { template: string; assets: ClientAssets }>
>;
