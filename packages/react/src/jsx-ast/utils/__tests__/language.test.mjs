import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getLanguageDisplayName } from '../language.mjs';

describe('getLanguageDisplayName', () => {
  it('names languages by their aliases and extensions', () => {
    assert.equal(getLanguageDisplayName('JS'), 'JavaScript');
    assert.equal(getLanguageDisplayName('mjs'), 'JavaScript');
  });

  it('gives unknown languages, and extensions languages share, as they are', () => {
    assert.equal(getLanguageDisplayName('kitten'), 'kitten');
    assert.equal(getLanguageDisplayName('txt'), 'txt');
  });
});
