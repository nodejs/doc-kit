import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '#generators/loader.mjs';
import { setConfig } from '#utils/configuration/index.mjs';

import { parseMarkdown } from '../parse.mjs';
import { loadMarkdownPlugins } from '../plugins.mjs';
import { getProcessor } from '../processor.mjs';

await setConfig({ target: ['ast'] });
await loadMarkdownPlugins(await loadGenerator('@doc-kit/core/ast'));

/**
 * Drops what only one of the parsers sets, and the positions, which are only
 * those of the surrounding text for an annotation.
 */
const comparable = tree =>
  JSON.parse(
    JSON.stringify(tree, (key, value) =>
      key === 'position' || key === 'data' || value === null ? undefined : value
    )
  );

/**
 * Asserts that Markdown parses into the same tree as with micromark.
 *
 * @param {string} source
 */
const assertMatchesMicromark = source =>
  assert.deepEqual(
    comparable(parseMarkdown(source)),
    comparable(getProcessor('ast').parse(source))
  );

describe('parseMarkdown', () => {
  it('parses a union', () => {
    assertMatchesMicromark('* `path` {string|Buffer} The path');
  });

  it('parses a generic, read as HTML', () => {
    assertMatchesMicromark('{Promise<Map<string, number>>} maps');
  });

  it('parses an array, read as a link', () => {
    assertMatchesMicromark('[link {string[]}](fs.md) and {[a, b]}');
  });

  it('parses underscores, read as emphasis', () => {
    assertMatchesMicromark('{_a_} and {snake_case_type}');
  });

  it('parses an escape', () => {
    assertMatchesMicromark('{string\\[]} and \\{string}');
  });

  it('parses nested braces', () => {
    assertMatchesMicromark('{Record<string, {a: number}>} maps');
  });

  it('parses code between its braces', () => {
    assertMatchesMicromark('{`a`|`b`}');
  });

  it('parses a table cell', () => {
    assertMatchesMicromark('| a |\n| - |\n| {string\\|null} |');
  });

  it('parses several lines', () => {
    assertMatchesMicromark('* {Object}\n  * `a` {string|\n    number} The a');
  });

  it('parses several lines of a block quote', () => {
    assertMatchesMicromark('> {string|\n> number} quoted');
  });

  it('parses a template literal', () => {
    assertMatchesMicromark('${a} and {b}');
  });

  it('parses braces that hold no type', () => {
    assertMatchesMicromark('{} and {!a} and { never closed');
  });

  it('parses braces of code and HTML', () => {
    assertMatchesMicromark('`{a}` and <b {c}> and\n\n```js\n{a}\n```');
  });

  it('parses braces of URLs', () => {
    assertMatchesMicromark(
      'https://nodejs.org/{a} and <https://nodejs.org/{b}> {c}'
    );
  });

  it('parses an annotation overlapping emphasis', () => {
    assertMatchesMicromark('**{a** b} and {c*d} e*');
  });

  it('parses an annotation overlapping code', () => {
    assertMatchesMicromark('{`} `{a}');
  });

  it('parses an annotation overlapping a paragraph', () => {
    assertMatchesMicromark('{a\n\nb}');
  });

  it('parses an entity standing for a brace', () => {
    assertMatchesMicromark('&#123;a} and {b}');
  });

  it('leaves it to micromark where satteri has no binary', async t => {
    const { mock } = t.mock.method(getProcessor('ast'), 'parse');

    parseMarkdown('{string}');
    assert.equal(mock.callCount(), 0);

    t.mock.property(process, 'arch', 's390x');

    const elsewhere = await import('../parse.mjs?s390x');

    elsewhere.parseMarkdown('{string}');
    assert.equal(mock.callCount(), 1);
  });

  it('gives an annotation the lines of its text', () => {
    const [, paragraph] = parseMarkdown('# Title\n\nA {string}').children;
    const [, annotation] = paragraph.children;

    assert.equal(annotation.type, 'typeAnnotation');
    assert.equal(annotation.position.start.line, 3);
  });
});
