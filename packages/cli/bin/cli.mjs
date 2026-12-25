#!/usr/bin/env node

import { constants } from 'node:os';
import process from 'node:process';

import { LogLevel } from '@doc-kit/core/logger/constants.mjs';
import logger from '@doc-kit/core/logger/index.mjs';
import { Command, Option } from 'commander';

import generate from './commands/generate.mjs';
import preview from './commands/preview.mjs';

const program = new Command()
  .name('doc-kit')
  .description('Builds and previews API documentation')
  .addOption(
    new Option('--log-level <level>', 'Log level')
      .default('info')
      .choices(Object.keys(LogLevel))
  )
  .hook('preAction', cmd => logger.setLogLevel(cmd.opts().logLevel))
  .addCommand(generate)
  .addCommand(preview);

// A signal ends the process without its `exit` event, on which generators remove
// their temporary files
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => process.exit(128 + constants.signals[signal]));
}

// Parse and execute command-line arguments
program.parse(process.argv);
