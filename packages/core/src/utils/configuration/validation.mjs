import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';

import { coerce } from 'semver';
import * as v from 'valibot';

import { DEFAULT_MAX_THREADS } from '#threading/constants.mjs';
import { isPlainObject } from '#utils/misc.mjs';
import {
  boolean,
  createValidator,
  either,
  InputError,
  list,
  matching,
  object,
  oneOrMany,
  record,
  schema,
  strictObject,
  string,
  stringOr,
  wholeNumber,
} from '#utils/validation.mjs';

import { DEFAULT_CHUNK_SIZE, DEFAULT_OUTPUT_DIRECTORY } from './constants.mjs';

/**
 * The name of the project being documented, from the manifest in the working
 * directory. Generators use it for titles, logos, and templated text.
 *
 * @returns {string}
 */
const detectProject = () => {
  try {
    return JSON.parse(readFileSync('package.json', 'utf8')).name ?? 'API Docs';
  } catch {
    return 'API Docs';
  }
};

const specifier = v.string(
  'Expected a module specifier (a package name or a path), as Markdown ' +
    'is processed in worker threads, which import the plugins themselves'
);

// A plugin's module specifier (a package name, or a path relative to the file
// declaring it), alone or with its options
export const plugin = either(
  Array.isArray,
  v.tupleWithRest([specifier], v.unknown()),
  specifier
);

const plugins = list(plugin);

export const markdownSchema = strictObject({
  // The remark plugin parsing Markdown documents
  parser: v.nullish(plugin),
  // remark plugins, run on Markdown syntax trees
  remarkPlugins: v.nullish(plugins),
  // rehype plugins, run on HTML syntax trees
  rehypePlugins: v.nullish(plugins),
  // recma plugins, run on JavaScript syntax trees
  recmaPlugins: v.nullish(plugins),
});

/**
 * A parsed version, also one of another copy of `semver`.
 *
 * @type {import('valibot').GenericSchema<import('semver').SemVer>}
 */
const semver = v.custom(
  value => typeof value?.major === 'number',
  'Expected a version such as "2.1.0"'
);

const version = v.pipe(
  v.union([v.string(), semver]),
  // Prerelease tags are kept, so an alpha's docs name the alpha
  // (`27.0.0-alpha.0.3.0`)
  v.transform(value =>
    typeof value === 'string'
      ? coerce(value, { includePrerelease: true })
      : value
  ),
  semver
);

/**
 * The path or URL of a document, or what it parses to.
 *
 * @param {import('valibot').ObjectEntries} item - What it parses to a list of
 */
const document = item =>
  v.nullish(either(Array.isArray, v.array(object(item)), v.string()));

// Falsy ones are skipped, as in `condition && 'path'`
const copiedPath = either(
  value => !value,
  v.unknown(),
  stringOr(record(v.string()))
);

// Not empty, which would write next to the sources
const output = v.nullable(
  v.pipe(v.string(), v.nonEmpty('Expected a path, or `null` to write nothing'))
);

// The options of `global`, which the section of a generator can override
const options = {
  // The name of the project being documented, used for titles, logos, and
  // templated text
  project: string(),

  // The version of the project being documented
  version: v.optional(version),

  // The repository, used for source and edit links. Without one, the UI
  // about it (e.g. the GitHub link) is left out.
  repository: v.nullish(matching(/^[\w.-]+\/[\w.-]+$/, '"owner/name"')),

  // The git ref source links point at
  ref: string(),

  // The URL of the published site, which templates referencing `{baseURL}`
  // (e.g. the page URLs of sitemap and llms-txt) need to produce absolute URLs.
  // A string, as the configuration is copied to worker threads.
  baseURL: v.nullish(v.pipe(v.string(), v.url())),

  // The paths or globs of the source files
  input: v.optional(list(v.string())),

  // The paths or globs of source files to leave out
  ignore: v.nullish(list(v.string())),

  // The directory to write to. With `null`, generators only return their
  // results.
  output: v.optional(output),

  // Whether to minify the output, in whatever form it may be
  minify: boolean(),

  // The major versions of the project
  changelog: document({ version: semver }),

  // The titles of the documents
  index: document({ section: v.string(), api: v.string() }),

  // Files and directories copied into the output, each a path, or the paths
  // to copy by where to
  pathsToCopy: v.nullish(v.array(copiedPath)),

  // Markdown plugins added to the pipeline of each generator processing
  // Markdown. A generator's own add to them, rather than replacing them.
  markdown: markdownSchema,
};

// Without defaults, as a section takes what it doesn't set from `global`
export const sectionSchema = object(options);

export const globalSchema = object({
  ...options,
  project: v.optional(v.string(), detectProject),
  version: v.optional(version, process.version),
  minify: boolean(false),
  output: v.optional(output, DEFAULT_OUTPUT_DIRECTORY),
  ref: string('HEAD'),
  // Without release history there is nothing to build a version picker
  // from, so generators render single-version output.
  changelog: v.optional(options.changelog, []),
  pathsToCopy: v.optional(options.pathsToCopy, ['assets', 'public', 'static']),
  markdown: strictObject({
    parser: v.nullish(plugin),
    remarkPlugins: v.nullish(plugins, []),
    rehypePlugins: v.nullish(plugins, []),
    recmaPlugins: v.nullish(plugins, []),
  }),
});

/**
 * A whole number, raised to 1 when lower.
 *
 * @param {number} fallback - Its default
 */
const count = fallback =>
  v.pipe(
    wholeNumber(fallback),
    v.transform(value => Math.max(value, 1))
  );

const runOptions = {
  // The generators to run: built-in names or import specifiers. A run
  // resolves to the results of each, in this order.
  target: v.optional(list(v.string())),
  global: globalSchema,
  // The number of threads the process is allowed to use.
  // The number of wasm memory instances is severely limited on
  // riscv64 with sv39. Running multiple generators that use wasm in
  // parallel could cause failures to allocate new wasm instance.
  // See also https://github.com/nodejs/node/pull/60591
  threads: count(
    process.arch === 'riscv64'
      ? 1
      : Math.min(availableParallelism(), DEFAULT_MAX_THREADS)
  ),
  // Number of items to process per worker thread
  chunkSize: count(DEFAULT_CHUNK_SIZE),
  // Keeps none of the requested generators' results, for runs that only need
  // what the generators write
  discardResults: boolean(),
  // Reuses what the previous build into the same output produced
  experimentalIncremental: boolean(false),
};

export const runSchema = object(runOptions);

// What a configuration file, a preset or the command line can hold. The
// generators aren't loaded yet, so of their sections only `markdown` is known.
export const configurationSchema = object(
  { ...runOptions, extends: v.nullish(oneOrMany(v.string())) },
  either(
    isPlainObject,
    object({ markdown: v.nullish(markdownSchema) }),
    v.unknown()
  )
);

export const validateConfiguration = createValidator(configurationSchema);

const validateSchema = createValidator(schema);

/**
 * The schema of a run's configuration, with the section of each generator.
 *
 * @param {Array<GeneratorMetadata>} generators - The loaded generators
 * @param {Partial<import('./types').Configuration>} config - The user's configuration
 */
const createRunSchema = (generators, config) => {
  const entries = { ...runOptions };

  for (const { name, configuration = v.unknown() } of generators) {
    if (name in entries) {
      throw new InputError(
        `A generator can't be named "${name}", as another one or an option is`
      );
    }

    // Checks the schema a function returns, which `loadGenerator` can't
    const section =
      typeof configuration === 'function'
        ? validateSchema(configuration(config), `configuration of "${name}"`)
        : configuration;

    entries[name] = v.pipe(sectionSchema, section);
  }

  return object(entries);
};

/**
 * Validates the configuration of a run, and returns it with the defaults of
 * each generator.
 *
 * @param {Partial<import('./types').Configuration>} config - The user's configuration
 * @param {string} name - Its name, for errors
 * @param {Array<GeneratorMetadata>} generators - The loaded generators
 */
export const validateRun = (config, name, generators) =>
  createValidator(createRunSchema(generators, config))(config, name);
