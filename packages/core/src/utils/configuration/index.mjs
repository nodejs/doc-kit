import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';

import { cosmiconfig } from 'cosmiconfig';
import { coerce } from 'semver';

import {
  loadGenerators,
  resolveGeneratorSpecifier,
} from '#generators/loader.mjs';
import logger from '#logger/index.mjs';
import { parseChangelog, parseIndex } from '#parsers/markdown.mjs';
import { DEFAULT_MAX_THREADS } from '#threading/constants.mjs';
import { enforceArray } from '#utils/array.mjs';
import { leftHandAssign } from '#utils/generators.mjs';
import { resolveSpecifier } from '#utils/loaders.mjs';
import {
  CONFIGURED_PLUGINS,
  PLUGIN_LISTS,
} from '#utils/markdown/constants.mjs';
import { resolveMarkdown } from '#utils/markdown/plugins.mjs';
import { deepMerge } from '#utils/misc.mjs';

import { DEFAULT_CHUNK_SIZE, DEFAULT_OUTPUT_DIRECTORY } from './constants.mjs';

const configExplorer = cosmiconfig('doc-kit');

/**
 * The name of the project being documented, from the manifest in the working
 * directory. Generators use it for titles, logos, and templated text.
 *
 * @returns {string | undefined}
 */
const detectProject = () => {
  try {
    return JSON.parse(readFileSync('package.json', 'utf8')).name;
  } catch {
    return undefined;
  }
};

/**
 * Gets the default configuration for the loaded generators
 *
 * @param {Map<string, GeneratorMetadata>} generators - Loaded generators
 * @param {Partial<import('./types').Configuration>} config - The user configuration
 */
export const getDefaultConfig = (generators, config) =>
  [...generators.values()].reduce(
    (acc, { name, defaultConfiguration = {} }) => {
      acc[name] =
        typeof defaultConfiguration === 'function'
          ? defaultConfiguration(config)
          : defaultConfiguration;

      return acc;
    },
    /** @type {import('./types').Configuration} */ ({
      global: {
        project: detectProject() ?? 'API Docs',
        version: process.version,
        minify: false,
        output: DEFAULT_OUTPUT_DIRECTORY,
        ref: 'HEAD',
        // Without release history there is nothing to build a version picker
        // from, so generators render single-version output.
        changelog: [],
        pathsToCopy: ['assets', 'public', 'static'],
        markdown: { remarkPlugins: [], rehypePlugins: [], recmaPlugins: [] },
      },

      // The number of wasm memory instances is severely limited on
      // riscv64 with sv39. Running multiple generators that use wasm in
      // parallel could cause failures to allocate new wasm instance.
      // See also https://github.com/nodejs/node/pull/60591
      threads:
        process.arch === 'riscv64'
          ? 1
          : Math.min(availableParallelism(), DEFAULT_MAX_THREADS),
      chunkSize: DEFAULT_CHUNK_SIZE,
      experimentalIncremental: false,
    })
  );

/**
 * Resolves the Markdown plugins of a configuration (in `global`, and each
 * generator's section) from the file declaring them.
 *
 * @param {Partial<import('./types').Configuration>} config - The configuration
 * @param {string} filePath - The file declaring it
 * @returns {Partial<import('./types').Configuration>}
 */
const resolveMarkdownPlugins = (config, filePath) =>
  Object.fromEntries(
    Object.entries(config).map(([name, value]) => {
      if (value?.markdown) {
        const label = `${name}.markdown`;
        const markdown = resolveMarkdown(value.markdown, label, filePath);

        return [name, { ...value, markdown }];
      }

      return [name, value];
    })
  );

/**
 * Loads an explicit configuration file or searches for one using cosmiconfig.
 *
 * @param {string} [filePath] - The path to an explicit configuration file
 * @returns {Promise<Partial<import('./types').Configuration>>} The loaded configuration object, or an empty object if none is found
 */
export const loadConfigFile = async filePath => {
  const result = filePath
    ? await configExplorer.load(filePath)
    : await configExplorer.search();

  if (!result) {
    return {};
  }

  let { extends: presets, ...config } = result.config ?? {};

  config = resolveMarkdownPlugins(config, result.filepath);

  for (const preset of enforceArray(presets ?? []).toReversed()) {
    const url = resolveSpecifier(preset, result.filepath);
    const module = await import(url);

    // A preset's Markdown plugins resolve from the preset
    config = deepMerge(
      resolveMarkdownPlugins(module.default ?? module, fileURLToPath(url)),
      config
    );
  }

  return config;
};

/**
 * Returns the Markdown plugins a generator takes: for each list of its
 * pipeline with a `'...'`, the global ones, then its own. Generators rendering
 * Markdown (with rehype or recma plugins) skip the global remark plugins,
 * which already ran in `ast`. Its own plugins it doesn't take are ignored with
 * a warning.
 *
 * @param {GeneratorMetadata} generator - The generator
 * @param {Partial<import('./types').MarkdownConfiguration>} [markdown] - Its own plugins
 * @param {import('./types').GlobalConfiguration} global - The global configuration
 * @returns {Partial<import('./types').MarkdownConfiguration> | undefined}
 */
const configureMarkdown = (generator, markdown = {}, global) => {
  const pipeline = generator.markdown ?? {};
  const renders = Boolean(pipeline.rehypePlugins || pipeline.recmaPlugins);
  const configured = {};

  for (const list of PLUGIN_LISTS) {
    if (!pipeline[list]?.includes(CONFIGURED_PLUGINS)) {
      if (markdown[list]?.length > 0) {
        logger.warn(
          `Ignoring \`${generator.name}.markdown.${list}\`: ` +
            `\`${generator.name}\` does not take them.`
        );
      }

      continue;
    }

    const plugins = markdown[list] ?? [];

    if (list === 'remarkPlugins' && renders) {
      configured[list] = plugins;
    } else {
      configured[list] = [...global.markdown[list], ...plugins];
    }
  }

  if (pipeline.parser) {
    configured.parser = markdown.parser ?? global.markdown.parser;
  }

  return generator.markdown && configured;
};

/**
 * Transforms configuration values that need async processing or coercion.
 * Only processes values that haven't been transformed yet (strings for changelog/index, non-coerced versions).
 *
 * @param {import('./types').GlobalConfiguration} value
 * @returns {Promise<import('./types').GlobalConfiguration>}
 */
const transformConfig = async value => {
  // Only coerce if it's a string (not already coerced). Prerelease tags are
  // kept, so an alpha's docs name the alpha (`27.0.0-alpha.0.3.0`).
  if (value.version && typeof value.version === 'string') {
    value.version = coerce(value.version, { includePrerelease: true });
  }

  for (const patterns of ['input', 'ignore']) {
    if (value[patterns]) {
      value[patterns] = enforceArray(value[patterns]);
    }
  }

  // Only parse if it's not already parsed
  if (value.changelog && !Array.isArray(value.changelog)) {
    value.changelog = await parseChangelog(value.changelog);
  }

  // Only parse if it's not already parsed
  if (value.index && !Array.isArray(value.index)) {
    value.index = await parseIndex(value.index);
  }

  return value;
};

/**
 * Reads a whole number, which the command line gives as text, raised to 1
 * when lower
 *
 * @param {'threads' | 'chunkSize'} name - The option
 * @param {number | string} value - Its configured value
 */
const toCount = (name, value) => {
  const count = Number(value);

  if (!Number.isInteger(count)) {
    throw new Error(`\`${name}\` must be a whole number, got "${value}"`);
  }

  return Math.max(count, 1);
};

/**
 * Converts CLI options into a config
 * @param {import('./types').CLIOptions} options
 * @returns {import('./types').Configuration}
 */
export const createConfigFromCLIOptions = options => ({
  global: {
    input: options.input,
    ignore: options.ignore,
    output: options.output,
    minify: options.minify,
    ref: options.gitRef,
    version: options.version,
    changelog: options.changelog,
    index: options.index,
  },
  metadata: {
    typeMap: options.typeMap,
  },
  target: options.target,
  threads: options.threads,
  chunkSize: options.chunkSize,
  experimentalIncremental: options.experimentalIncremental,
});

/**
 * Asserts that the resolved configuration has everything needed to run:
 * at least one generator `target` and an `input` to read source files from.
 * These may come from CLI flags or a config file; by this point both sources
 * have been merged, so we validate the result rather than the raw options.
 *
 * @param {import('./types').Configuration} config - The merged configuration
 */
export const assertRunnableOptions = config => {
  if (!config.target || !config.global?.input) {
    throw new Error(
      'Both a `target` and an `input` must be provided, either via ' +
        '`--target`/`--input` or a configuration file. ' +
        'Run `doc-kit generate --help` for usage.'
    );
  }
};

/**
 * Creates a complete run configuration by merging config file, user options, and defaults.
 * Processes and validates configuration values including version coercion, changelog parsing,
 * and constraint enforcement for threads and chunk size.
 *
 * @param {import('./types').CLIOptions} options - User-provided configuration options
 * @returns {Promise<import('./types').Configuration>} The configuration
 */
export const createRunConfiguration = async options => {
  const config = await loadConfigFile(options.configFile);
  config.target &&= enforceArray(config.target);

  // Resolve user configuration first so dynamic defaults can use it
  const cliConfig = createConfigFromCLIOptions(options);
  const intermediate = deepMerge(config, cliConfig);

  // Resolve shorthand targets into import specifiers, then load the requested
  // generators (and their dependency closure) so their defaults can be applied
  intermediate.target &&= intermediate.target.map(resolveGeneratorSpecifier);
  const generators = await loadGenerators(intermediate.target ?? []);

  const merged = deepMerge(
    getDefaultConfig(generators, intermediate),
    intermediate
  );

  // These need to be coerced
  merged.threads = toCount('threads', merged.threads);
  merged.chunkSize = toCount('chunkSize', merged.chunkSize);

  if (process.arch === 'riscv64' && merged.threads > 1) {
    logger.warn(
      `Using ${merged.threads} threads might cause failures when ` +
        'allocating wasm memory due to insufficient virtual address space ' +
        'on riscv64 with sv39. Please consider using only a single thread.'
    );
  }

  // Transform global config if it wasn't already done
  await transformConfig(merged.global);

  // Now assign to each generator config (they inherit from global)
  await Promise.all(
    [...generators.values()].map(async generator => {
      const value = merged[generator.name];

      // Transform generator-specific overrides
      await transformConfig(value);

      // A generator's own Markdown plugins add to the global ones. Set even
      // when undefined, so the assignment below doesn't copy the global ones
      value.markdown = configureMarkdown(
        generator,
        value.markdown,
        merged.global
      );

      // Assign from global (this populates missing values from global)
      leftHandAssign(value, merged.global);
    })
  );

  return merged;
};

/** @type {import('./types').Configuration} */
let config;

/**
 * Configuration setter
 * @param {import('./types').Configuration | import('./types').CLIOptions} options
 * @returns {Promise<import('./types').Configuration>}
 */
export const setConfig = async options =>
  (config = isMainThread ? await createRunConfiguration(options) : options);

/**
 * Configuration getter
 * @template {keyof import('./types').Configuration} T
 * @param {T} generator
 * @returns {T extends keyof import('./types').Configuration ? import('./types').Configuration[T] : import('./types').Configuration}
 */
const getConfig = generator => (generator ? config[generator] : config);

export default getConfig;
