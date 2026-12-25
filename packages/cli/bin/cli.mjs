#!/usr/bin/env node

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

// Parse and execute command-line arguments
program.parseAsync(process.argv).catch(error => {
  logger.error(error);
  process.exit(1);
});
