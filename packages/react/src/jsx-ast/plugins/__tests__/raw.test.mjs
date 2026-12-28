import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { h } from 'hastscript';
import { unified } from 'unified';

import raw from '../raw.mjs';

const processor = unified().use(raw);

const createCode = () => ({
  ...h('code', { className: ['language-js'] }, 'a'),
  data: { meta: 'displayName="A"' },
});

describe('raw', () => {
  it('parses the HTML of a page', () => {
    const tree = processor.runSync(
      h(null, [{ type: 'raw', value: '<b>bold</b>' }])
    );

    assert.deepEqual(
      tree.children.map(({ tagName }) => tagName),
      ['b']
    );
  });

  it('keeps the metadata of fenced code next to HTML', () => {
    const tree = processor.runSync(
      h(null, [{ type: 'raw', value: '<b>bold</b>' }, h('pre', createCode())])
    );

    const [, pre] = tree.children;
    const [code] = pre.children;

    assert.equal(code.data.meta, 'displayName="A"');
    assert.deepEqual(code.properties, { className: ['language-js'] });
  });

  it('leaves a page without HTML as it is', () => {
    const tree = h(null, [h('pre', createCode())]);
    const before = structuredClone(tree);

    assert.equal(processor.runSync(tree), tree);
    assert.deepEqual(tree, before);
  });
});
