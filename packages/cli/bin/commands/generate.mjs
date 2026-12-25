import createGenerator from '@doc-kit/core';
import { publicGenerators } from '@doc-kit/core/generators/index.mjs';
import {
  assertRunnableOptions,
  setConfig,
} from '@doc-kit/core/utils/configuration/index.mjs';
import { Command, Option } from 'commander';

const { runGenerators } = createGenerator();

/**
 * Builds the docs, also for the `preview` command
 *
 * @param {import('@doc-kit/core/utils/configuration/types').CLIOptions} opts
 * @param {Command} command - The command asking for the build
 * @returns {Promise<string>} The directory the docs were written to
 */
export const build = async (opts, command) => {
  const config = await setConfig(opts);

  try {
    assertRunnableOptions(config);
  } catch (error) {
    command.error(`error: ${error.message}`);
  }

  await runGenerators({ ...config, discardResults: true });

  return config.global.output;
};

/**
 * The `generate` options, also shared with the `preview` command, which
 * builds on demand when any of them but `--output` is passed
 */
export const generateOptions = [
  new Option('--config-file <path>', 'Config file'),
  new Option('-i, --input <patterns...>', 'Input file patterns (glob)'),
  new Option(
    '-t, --target <generator...>',
    'Target generator(s): a built-in name ' +
      `(${Object.keys(publicGenerators).join(', ')}) ` +
      'or an import specifier for a custom generator'
  ),
  new Option('--ignore <patterns...>', 'Ignore file patterns (glob)'),
  new Option('-o, --output <directory>', 'The output directory'),
  new Option('-p, --threads <number>', 'Number of threads to use (minimum: 1)'),
  new Option(
    '--chunk-size <number>',
    'Number of items to process per worker thread (minimum: 1)'
  ),
  new Option('-v, --version <semver>', 'Target Node.js version'),
  new Option('-c, --changelog <url>', 'Changelog URL or path'),
  new Option('--git-ref <ref>', 'Git ref'),
  new Option('--index <url>', 'index.md URL or path'),
  new Option('--minify', 'Minify?'),
  new Option('--type-map <url>', 'Type map URL or path'),
];

const generate = new Command('generate').description('Generate API docs');

generateOptions.forEach(option => generate.addOption(option));

export default generate.action(build);
