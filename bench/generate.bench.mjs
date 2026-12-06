import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { withCodSpeed } from '@codspeed/tinybench-plugin';
import createGenerator from '@doc-kit/core';
import logger from '@doc-kit/core/logger/index.mjs';
import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';
import { Bench } from 'tinybench';

import config from './doc-kit.config.mjs';

logger.setLogLevel('warn');

const configFile = join(import.meta.dirname, 'doc-kit.config.mjs');
const targets = process.argv.length > 2 ? process.argv.slice(2) : config.target;

const bench = withCodSpeed(
  new Bench({ warmup: false, iterations: 1, time: 0, throws: true })
);

for (const name of targets) {
  const output = join(import.meta.dirname, '../out', name);
  let runGenerators;
  let options;
  let start;

  // tinybench calls a function that isn't `async` to see if it returns a
  // promise, before `beforeAll` has set `runGenerators`
  bench.add(name, async () => runGenerators(options), {
    beforeAll: async () => {
      ({ runGenerators } = createGenerator());
      // CodSpeed's CPU simulation runs one thread at a time
      options = await setConfig({
        configFile,
        target: [name],
        output,
        threads: 1,
      });
    },
    beforeEach: () => {
      start = performance.now();
    },
    afterEach: () => {
      console.log(
        `${name}: ${((performance.now() - start) / 1000).toFixed(2)}s`
      );
    },
    afterAll: () => rm(output, { recursive: true, force: true }),
  });
}

await bench.run();
