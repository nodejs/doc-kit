import type { InferInput, InferOutput } from 'valibot';

import type { ReleaseEntry } from '#parsers/types';

import type {
  configurationSchema,
  globalSchema,
  plugin,
  runSchema,
  sectionSchema,
} from './validation.mjs';

// The configuration of a run, once resolved
export type Configuration = InferOutput<typeof runSchema> & {
  global: GlobalConfiguration;
} & {
  // The section of each generator: its own options, and the global ones it
  // doesn't set itself
  [K in keyof AllGenerators]?: GlobalConfiguration & Record<string, any>;
};

export type GlobalConfiguration = InferOutput<typeof globalSchema> & {
  // Loaded from the documents given
  changelog: Array<ReleaseEntry>;
  index?: Array<{ section: string; api: string }>;
};

// What a configuration file or a preset default-exports
export type UserConfiguration = InferInput<typeof configurationSchema> & {
  [K in keyof AllGenerators]?: InferInput<typeof sectionSchema> &
    Record<string, any>;
};

export type PluginEntry = InferOutput<typeof plugin>;

// The plugins of a Markdown pipeline
export type PluginLists<Entry> = Record<
  'remarkPlugins' | 'rehypePlugins' | 'recmaPlugins',
  Array<Entry>
>;

export type MarkdownConfiguration = PluginLists<PluginEntry> & {
  parser?: PluginEntry;
};

// A generator's Markdown pipeline, whose lists take the configured plugins in
// place of `'...'`, and the parser, its own by default, in place of `'parser'`
export type MarkdownPipeline = Partial<
  PluginLists<PluginEntry | '...' | 'parser'>
> &
  Pick<MarkdownConfiguration, 'parser'>;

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
