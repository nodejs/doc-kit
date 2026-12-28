import { startDev } from '@doc-kit/core/dev/index.mjs';
import {
  assertRunnableOptions,
  setConfig,
} from '@doc-kit/core/utils/configuration/index.mjs';
import { Command, InvalidArgumentError, Option } from 'commander';

import { errorWrap } from '../utils.mjs';
import { generateOptions } from './generate.mjs';

/**
 * @param {string} value
 * @returns {number}
 */
const parsePort = value => {
  const port = Number(value);

  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new InvalidArgumentError('It must be a number from 0 to 65535.');
  }

  return port;
};

const dev = new Command('dev')
  .description('Serve the docs locally, updating them as their sources change')
  .addOption(
    new Option('--port <number>', 'Port to serve on')
      .default(3000)
      .argParser(parsePort)
  )
  .addOption(
    new Option('--host <host>', 'Host to listen on').default('localhost')
  );

for (const option of generateOptions) {
  dev.addOption(option);
}

export default dev.action(
  errorWrap(async ({ host, port, ...opts }) => {
    const config = await setConfig(opts);
    assertRunnableOptions(config);

    await startDev(config, { host, port });
  })
);
