import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createValidator } from '@doc-kit/core/utils/validation.mjs';

import html from '../index.mjs';

/**
 * The options of `html`, with their defaults.
 *
 * @param {object} options
 */
const configure = options =>
  createValidator(html.configuration({}))(options, 'options');

describe('html configuration', () => {
  it('takes components without a name', () => {
    const components = { Hero: { source: './Hero.jsx' }, Button: './Button' };

    assert.deepEqual(configure({ components }).components, components);
  });

  it('rejects lists and records missing a value', () => {
    for (const options of [
      { stylesheets: [undefined] },
      { imports: { '#theme/Logo': undefined } },
      { components: [] },
    ]) {
      assert.throws(() => configure(options), { name: 'InputError' });
    }
  });

  it('adds the configured imports to the built-in ones', () => {
    const { imports } = configure({
      imports: { '#theme/Logo': 'logo', '#my/module': 'module' },
    });

    assert.equal(imports['#theme/Logo'], 'logo');
    assert.equal(imports['#my/module'], 'module');
    assert.match(imports['#theme/Layout'], /Layout$/);
  });
});
