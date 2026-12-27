import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '../loader.mjs';

/**
 * The specifier of a module with this source.
 *
 * @param {string} source
 */
const moduleOf = source => `data:text/javascript,${encodeURIComponent(source)}`;

describe('loadGenerator', () => {
  it('rejects a module that is not a generator', async () => {
    await assert.rejects(
      loadGenerator(moduleOf('export default { name: "x", generate: 1 }')),
      { name: 'InputError', message: /at generate$/ }
    );
  });

  it('rejects a configuration that is not a schema', async () => {
    const source =
      'export default { name: "x", generate() {}, configuration: { a: 1 } }';

    await assert.rejects(loadGenerator(moduleOf(source)), {
      name: 'InputError',
      message: /Expected a Valibot schema.*\n.*at configuration$/,
    });
  });
});
