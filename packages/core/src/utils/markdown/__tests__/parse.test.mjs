import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { selectAll } from 'unist-util-select';

import { loadGenerator } from '#generators/loader.mjs';
import { setConfig } from '#utils/configuration/index.mjs';

import { loadMarkdownPlugins } from '../plugins.mjs';
import { getProcessor } from '../processor.mjs';

const ast = await loadGenerator('@doc-kit/core/ast');

const PARSER = import.meta.resolve('../parse.mjs');

// A plugin that turns indented code off, through a micromark extension
const EXTENDING_PLUGIN = `data:text/javascript,
  export default function () {
    const extension = { disable: { null: ['codeIndented'] } };

    (this.data().micromarkExtensions ??= []).push(extension);
  }
`;

/**
 * Parses Markdown as `ast` does, with a configuration.
 *
 * @param {string} source
 * @param {Partial<import('#utils/configuration/types').MarkdownConfiguration>} [markdown]
 */
const parse = async (source, markdown) => {
  await setConfig({ target: ['ast'] });
  await loadMarkdownPlugins(ast, markdown);

  return getProcessor('ast').parse(source);
};

/**
 * Drops what only one of the parsers sets.
 */
const comparable = tree =>
  JSON.parse(
    JSON.stringify(tree, (key, value) =>
      key === 'position' || key === 'data' || value === null ? undefined : value
    )
  );

/**
 * Asserts that Markdown parses into the same tree with both parsers.
 *
 * @param {string} source
 */
const assertMatchesMicromark = async source => {
  const tree = await parse(source);
  const expected = await parse(source, { parser: 'remark-parse' });

  assert.deepEqual(comparable(tree), comparable(expected));
};

describe('remarkSatteri', () => {
  it('parses Markdown as micromark does', async () => {
    await assertMatchesMicromark(
      '# `a` _b_\n\n* c\n  * [d](e.md)\n\n> f\n\n```js\ng\n```'
    );
  });

  it('parses GFM as micromark does', async () => {
    await assertMatchesMicromark(
      '| a |\n| - |\n| b\\|c |\n\n~~d~~[^1] https://nodejs.org\n\n[^1]: e'
    );
  });

  it('parses HTML, comments, and types as micromark does', async () => {
    await assertMatchesMicromark(
      '<!-- YAML\nadded: v1.0.0\n-->\n\nA <b>c</b> {Array<d>}'
    );
  });

  it('parses with satteri alongside other remark plugins', async () => {
    const tree = await parse('    not code', {
      remarkPlugins: [EXTENDING_PLUGIN],
    });

    assert.equal(tree.children[0].type, 'code');
  });

  it('parses math with its feature, as `remark-math` does', async () => {
    const tree = await parse('$a_{b}$\n\n$$\nc\n$$', {
      parser: [PARSER, { features: { math: true } }],
    });

    const [paragraph, math] = tree.children;

    assert.deepEqual(paragraph.children[0].data, {
      hName: 'code',
      hProperties: { className: ['language-math', 'math-inline'] },
      hChildren: [{ type: 'text', value: 'a_{b}' }],
    });
    assert.equal(math.data.hName, 'pre');
    assert.deepEqual(math.data.hChildren[0].children, [
      { type: 'text', value: 'c' },
    ]);
  });

  it('keeps the escaped pipes of math in a table, as `remark-math` does', async () => {
    const tree = await parse('| $a\\|b$ |\n| - |', {
      parser: [PARSER, { features: { math: true } }],
    });

    const [math] = selectAll('inlineMath', tree);

    assert.equal(math.value, 'a\\|b');
    assert.deepEqual(math.data.hChildren, [{ type: 'text', value: 'a\\|b' }]);
  });

  it('finds the types around the directives of its feature', async () => {
    const tree = await parse(
      '::a[b {string}]{c=d}\n\n::e{f=g}\n\n:h[{integer}]{i=j}',
      { parser: [PARSER, { features: { directive: true } }] }
    );

    assert.deepEqual(
      selectAll('typeAnnotation', tree).map(node => node.value),
      ['string', 'integer']
    );
    assert.deepEqual(tree.children[0].attributes, { c: 'd' });
    assert.deepEqual(tree.children[1].attributes, { f: 'g' });
  });

  it('leaves syntax extensions to a micromark parser', async () => {
    const tree = await parse('    not code', {
      parser: 'remark-parse',
      remarkPlugins: [EXTENDING_PLUGIN],
    });

    assert.equal(tree.children[0].type, 'paragraph');
  });
});
