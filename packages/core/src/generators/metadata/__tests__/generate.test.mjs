import assert from 'node:assert/strict';
import { it } from 'node:test';

import { u } from 'unist-builder';

import { setConfig } from '#utils/configuration/index.mjs';

import createParallelWorker from '../../../threading/parallel.mjs';
import metadata from '../index.mjs';

await setConfig({ target: ['metadata'] });

it('assigns unique module IDs across batches and shares them within a document', async () => {
  const heading = depth => u('heading', { depth }, [u('text', 'Example')]);
  const document = path => ({
    path,
    tree: u('root', [heading(1), heading(2)]),
  });
  const inputs = [[document('/api.A')], [document('/apiA')]];
  const worker = createParallelWorker('metadata', metadata, null, {
    threads: 1,
    chunkSize: 1,
  });

  const entries = await Array.fromAsync(metadata.generate(inputs, worker));
  assert.deepEqual(
    entries.flat().map(entry => entry.api),
    ['apia', 'apia', 'apia-1', 'apia-1']
  );
});
