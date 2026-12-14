import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { setConfig } from '#utils/configuration/index.mjs';

import { generate } from '../generate.mjs';

await setConfig({ target: ['json'] });

const entry = (path, depth = 1) => ({ api: 'apia', path, heading: { depth } });

describe('JSON modules', () => {
  it('rejects conflicting paths before starting the worker', async t => {
    const entries = [entry('/api.A'), entry('/apiA')];
    const stream = t.mock.fn(() => []);

    await assert.rejects(
      Array.fromAsync(generate(entries, { stream })),
      /module ID "apia".*"\/api\.A".*"\/apiA"/
    );
    assert.equal(stream.mock.callCount(), 0);
  });

  it('keeps multiple headings from the same path together', async t => {
    const entries = [entry('/apiA'), entry('/apiA', 2), entry('/apiA')];
    const stream = t.mock.fn(() => []);

    await Array.fromAsync(generate(entries, { stream }));

    assert.deepEqual(stream.mock.calls[0].arguments[0], [
      { head: entries[0], entries },
    ]);
  });
});
