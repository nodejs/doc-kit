import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '#generators/loader.mjs';
import getConfig, { setConfig } from '#utils/configuration/index.mjs';

import { parseMarkdown } from '../parse.mjs';
import { loadMarkdownPlugins } from '../plugins.mjs';
import { getProcessor } from '../processor.mjs';

await loadMarkdownPlugins(await loadGenerator('@doc-kit/core/ast'));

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
 * Asserts that Markdown parses into the same tree as with micromark, without
 * micromark.
 *
 * @param {import('node:test').TestContext} t
 * @param {string} source
 */
const assertMatchesMicromark = async (t, source) => {
  await setConfig({ target: ['ast'] });

  const processor = getProcessor('ast');
  const expected = processor.parse(source);
  const { mock } = t.mock.method(processor, 'parse');
  const tree = await parseMarkdown(source);

  assert.equal(mock.callCount(), 0);
  assert.deepEqual(comparable(tree), comparable(expected));
};

describe('parseMarkdown', () => {
  it('parses Markdown as micromark does', async t => {
    await assertMatchesMicromark(
      t,
      '# `a` _b_\n\n* c\n  * [d](e.md)\n\n> f\n\n```js\ng\n```'
    );
  });

  it('parses GFM as micromark does', async t => {
    await assertMatchesMicromark(
      t,
      '| a |\n| - |\n| b\\|c |\n\n~~d~~[^1] https://nodejs.org\n\n[^1]: e'
    );
  });

  it('parses HTML and comments as micromark does', async t => {
    await assertMatchesMicromark(
      t,
      '<!-- YAML\nadded: v1.0.0\n-->\n\nA <b>c</b> d'
    );
  });

  it('leaves it to micromark where satteri has no binary', async t => {
    await setConfig({ target: ['ast'] });

    const { mock } = t.mock.method(getProcessor('ast'), 'parse');

    t.mock.property(process, 'arch', 's390x');

    const elsewhere = await import('../parse.mjs?s390x');

    await elsewhere.parseMarkdown('# a');

    assert.equal(mock.callCount(), 1);
  });

  it('leaves it to micromark with remark plugins configured', async t => {
    await setConfig({ target: ['ast'] });

    t.mock.property(getConfig('ast').markdown, 'remarkPlugins', ['remark-gfm']);

    const { mock } = t.mock.method(getProcessor('ast'), 'parse');

    await parseMarkdown('# a');

    assert.equal(mock.callCount(), 1);
  });
});
