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

// The first builds of a process are several times slower than the rest, so they
// are left out. CodSpeed's memory mode ignores these, and measures one build.
const bench = withCodSpeed(
  new Bench({
    warmupIterations: 5,
    warmupTime: 0,
    iterations: 10,
    time: 1000,
    throws: true,
  })
);

for (const name of targets) {
  const output = join(import.meta.dirname, '../out', name);
  let runGenerators;
  let options;

  // tinybench calls a function that isn't `async` to see if it returns a
  // promise, before `beforeAll` has set `runGenerators`
  bench.add(name, async () => runGenerators(options), {
    beforeAll: async () => {
      ({ runGenerators } = createGenerator());
      // Starting workers takes longer than most of these builds
      options = await setConfig({
        configFile,
        target: [name],
        output,
        threads: 1,
      });
    },
    // Every build writes to an empty directory
    afterEach: () => rm(output, { recursive: true, force: true }),
  });
}

await bench.run();

console.table(bench.table());
