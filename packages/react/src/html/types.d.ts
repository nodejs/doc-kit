import type { MetadataEntry } from '@doc-kit/core/generators/metadata/types';
import type { GlobalConfiguration } from '@doc-kit/core/utils/configuration/types';
import type { InferOutput } from 'valibot';

import type { PageCode } from '../jsx-ast/types';
import type { component } from './validation.mjs';

// A component's import, with its name
export type JSXImportConfig = Exclude<InferOutput<typeof component>, string> & {
  name: string;
};

export type Configuration = InferOutput<
  ReturnType<typeof import('./index.mjs').default.configuration>
>;

export interface ResolvedWebConfiguration
  extends GlobalConfiguration, Configuration {}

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
  // Every file the build wrote, so a later incremental build can remove them.
  emitted?: Array<string>;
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

export type Generator = GeneratorMetadata<
  Generate<
    AsyncIterable<Array<PageCode | { manifest: Array<MetadataEntry> }>>,
    Promise<void>
  >,
  ProcessChunk<PageTask, string, { template: string; assets: ClientAssets }>
>;
