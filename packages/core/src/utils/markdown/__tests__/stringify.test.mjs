import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseDocument } from '../parse.mjs';
import { stringify } from '../stringify.mjs';

const features = {
  math: true,
  directive: true,
  superscript: true,
  subscript: true,
  definitionList: true,
};

describe('stringify', () => {
  for (const source of [
    'a $x^{2}$ b',
    'a $$x$y$$ b',
    '| a      |\n| ------ |\n| $x\\|y$ |',
    '> $$\n> \\frac{a}{b}\n> $$',
    'H~2~O and 2^3^',
    'a\n:   b\n\n    c\n:   d',
    ':a[b]{c="d"}',
    '::a[b]',
    '\\$5 and \\$6',
    '\\$\\$\na\n\\$\\$',
    'a \\^b\\^ and \\~c\\~',
    '\\:a and b',
    'a\n\\: b',
    '::::a[b]\nc\n\n:::d\ne\n:::\n::::',
  ]) {
    it(`writes ${JSON.stringify(source)} back`, () => {
      assert.equal(
        stringify(parseDocument(source, { features }), false, features),
        source
      );
    });
  }

  it('keeps math apart from single dollars that are not', () => {
    const options = { features: { math: { singleDollarTextMath: false } } };
    const source = 'a $$x$$ b';

    assert.equal(
      stringify(parseDocument(source, options), false, options.features),
      source
    );
  });

  it('does not escape the markers of features that are off', () => {
    assert.equal(stringify(parseDocument('$5 a:b 2^3')), '$5 a:b 2^3');
  });
});
