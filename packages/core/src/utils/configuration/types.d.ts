import type { SemVer } from 'semver';

import type { ReleaseEntry } from '#parsers/types';

export type Configuration = {
  global: GlobalConfiguration;

  // The generators to run: built-in names or import specifiers. A run
  // resolves to the results of each, in this order.
  target: Array<keyof AvailableGenerators | (string & {})>;

  // The number of threads the process is allowed to use
  threads: number;

  // Number of items to process per worker thread
  chunkSize: number;

  // Keeps none of the requested generators' results, for runs that only need
  // what the generators write
  discardResults?: boolean;

  // Reuses what the previous build into the same output produced
  experimentalIncremental: boolean;
} & {
  // The section of each generator: its own options, and the global ones it
  // doesn't set itself
  [K in keyof AllGenerators]?: GlobalConfiguration & Record<string, any>;
};

export type GlobalConfiguration = {
  // The name of the project being documented, used for titles, logos, and
  // templated text (defaults to the `name` in the working directory's
  // `package.json`)
  project: string;

  // The repository (`owner/name`), used for source and edit links; when
  // omitted, repository-specific UI (e.g. the GitHub link) is omitted
  repository?: string;

  // The path to the input source files. This parameter accepts globs and can
  // be a glob when passed to a generator.
  input: string | string[];

  // The path or glob patterns used to ignore files from the input source files.
  ignore: string | string[];

  // The path used to output generated files, this is to be considered
  // the base path that any generator will use for generating files
  // This parameter accepts globs but when passed to generators will contain
  // the already resolved absolute path to the output folder
  output: string;

  // Whether or not the minify the output, in whatever form it may be
  minify: boolean;

  // Target Node.js version for the generation of the API docs
  version: SemVer;

  // A list of all major versions and their respective release information
  changelog: Array<ReleaseEntry>;

  // A list of all the titles of all the documentation files
  index: Array<{ section: string; api: string }>;

  // The base URL of the published site; templates referencing `{baseURL}`
  // (e.g. sitemap and llms-txt page URLs) need it to produce absolute URLs
  // A string, as the configuration is copied to worker threads
  baseURL?: string;

  // Git ref (i.e. HEAD)
  ref: string;

  // Markdown plugins added to the pipeline of each generator processing
  // Markdown. A generator's own `markdown` adds to them, rather than
  // replacing them.
  markdown: MarkdownConfiguration;
};

// A plugin's module specifier (a package name, or a path relative to the file
// declaring it), alone or with its options
export type PluginEntry = string | [specifier: string, options?: unknown];

export type MarkdownConfiguration = {
  // The plugin parsing Markdown documents, in place of satteri
  parser?: string;

  // remark plugins, run on Markdown syntax trees
  remarkPlugins: Array<PluginEntry>;

  // rehype plugins, run on HTML syntax trees
  rehypePlugins: Array<PluginEntry>;

  // recma plugins, run on JavaScript syntax trees
  recmaPlugins: Array<PluginEntry>;
};

// A generator's Markdown pipeline, where each list takes the configured
// plugins in place of its `'...'`
export type MarkdownPipeline = {
  [List in keyof Omit<MarkdownConfiguration, 'parser'>]?: Array<
    PluginEntry | 'parser' | '...'
  >;
} & { parser?: string };

// The options of the `generate` command, as the command line gives them:
// what createRunConfiguration() merges over the configuration file
export type CLIOptions = {
  configFile?: string;
  input?: string[];
  target?: string[];
  ignore?: string[];
  output?: string;
  threads?: number | string;
  chunkSize?: number | string;
  version?: string;
  changelog?: string;
  gitRef?: string;
  index?: string;
  minify?: boolean;
  typeMap?: string;
  experimentalIncremental?: boolean;
};
