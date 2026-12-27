import { fileURLToPath } from 'node:url';
import { isMainThread } from 'node:worker_threads';

import { cosmiconfig } from 'cosmiconfig';

import {
  loadGenerators,
  resolveGeneratorSpecifier,
} from '#generators/loader.mjs';
import logger from '#logger/index.mjs';
import { parseChangelog, parseIndex } from '#parsers/markdown.mjs';
import { enforceArray } from '#utils/array.mjs';
import { leftHandAssign } from '#utils/generators.mjs';
import { importModule, resolveSpecifier } from '#utils/loaders.mjs';
import {
  CONFIGURED_PLUGINS,
  PLUGIN_LISTS,
} from '#utils/markdown/constants.mjs';
import { resolveMarkdown } from '#utils/markdown/plugins.mjs';
import { deepMerge } from '#utils/misc.mjs';
import { InputError } from '#utils/validation.mjs';

import { validateConfiguration, validateRun } from './validation.mjs';

/**
 * Validates a configuration, and resolves its Markdown plugins (in `global`,
 * and each generator's section) from the file declaring them.
 *
 * @param {Partial<import('./types').Configuration>} config - The configuration
 * @param {string} filePath - The file declaring it
 * @returns {Partial<import('./types').Configuration>}
 */
const readConfig = (config, filePath) => {
  validateConfiguration(config, `configuration in ${filePath}`);

  return Object.fromEntries(
    Object.entries(config).map(([name, value]) => {
      if (value?.markdown) {
        const markdown = resolveMarkdown(value.markdown, filePath);

        return [name, { ...value, markdown }];
      }

      return [name, value];
    })
  );
};

/**
 * Reads the given configuration file, or the one it finds.
 *
 * @param {string} [filePath] - The path to an explicit configuration file
 */
const findConfig = async filePath => {
  // Created here, as it reads the working directory's `package.json`
  const explorer = cosmiconfig('doc-kit');

  return filePath ? explorer.load(filePath) : explorer.search();
};

/**
 * Loads an explicit configuration file or searches for one using cosmiconfig.
 *
 * @param {string} [filePath] - The path to an explicit configuration file
 * @returns {Promise<Partial<import('./types').Configuration>>} The loaded configuration object, or an empty object if none is found
 */
export const loadConfigFile = async filePath => {
  const result = await findConfig(filePath);

  if (!result) {
    return {};
  }

  let { extends: presets, ...config } = readConfig(
    result.config ?? {},
    result.filepath
  );

  for (const preset of enforceArray(presets ?? []).toReversed()) {
    const url = resolveSpecifier(preset, result.filepath);
    const module = await importModule(url);

    // A preset's Markdown plugins resolve from the preset
    config = deepMerge(
      readConfig(module.default ?? module, fileURLToPath(url)),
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
 * Loads the documents a section gives the path or URL of, in place.
 *
 * @param {import('./types').GlobalConfiguration} value - The section
 */
const loadDocuments = async value => {
  // Only parse if it's not already parsed
  if (value.changelog && !Array.isArray(value.changelog)) {
    value.changelog = await parseChangelog(value.changelog);
  }

  // Only parse if it's not already parsed
  if (value.index && !Array.isArray(value.index)) {
    value.index = await parseIndex(value.index);
  }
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
  if (!config.target?.length || !config.global?.input?.length) {
    throw new InputError(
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

  const cliConfig = createConfigFromCLIOptions(options);
  validateConfiguration(cliConfig, 'options');

  const intermediate = deepMerge(config, cliConfig);

  // Resolve shorthand targets into import specifiers, then load the requested
  // generators (and their dependency closure) so their defaults can be applied
  intermediate.target &&= intermediate.target.map(resolveGeneratorSpecifier);
  const generators = await loadGenerators(intermediate.target ?? []);

  // Merged over what it was parsed from, as schemas can leave out the options
  // they don't know, such as the global ones in a generator's section
  const merged = deepMerge(
    intermediate,
    validateRun(intermediate, 'configuration', [...generators.values()])
  );

  if (process.arch === 'riscv64' && merged.threads > 1) {
    logger.warn(
      `Using ${merged.threads} threads might cause failures when ` +
        'allocating wasm memory due to insufficient virtual address space ' +
        'on riscv64 with sv39. Please consider using only a single thread.'
    );
  }

  await loadDocuments(merged.global);

  // Now assign to each generator config (they inherit from global)
  await Promise.all(
    [...generators.values()].map(async generator => {
      const value = merged[generator.name];

      await loadDocuments(value);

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
