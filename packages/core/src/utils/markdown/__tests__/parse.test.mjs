import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '#generators/loader.mjs';
import { setConfig } from '#utils/configuration/index.mjs';

import {
  findType,
  findTypeEnd,
  getValueAfter,
  getValueBefore,
  isURL,
  parseMarkdown,
  restoreTypes,
  splitAtType,
} from '../parse.mjs';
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
const assertMatchesMicromark = async source => {
  const tree = await parseMarkdown(source);

  assert.deepEqual(
    comparable(tree),
    comparable(getProcessor('ast').parse(source))
  );
};

/**
 * A text node at an offset of its source.
 *
 * @param {string} value
 * @param {number} [offset]
 * @param {number} [length] - Its length in the source, if it differs
 */
const createText = (value, offset = 0, length = value.length) => ({
  type: 'text',
  value,
  position: { start: { offset }, end: { offset: offset + length } },
});

describe('isURL', () => {
  const link = { type: 'link', position: { start: { offset: 0 } } };

  it('is true for a bare or `<...>` URL', () => {
    assert.ok(isURL(link, 'https://nodejs.org'));
    assert.ok(isURL(link, '<https://nodejs.org>'));
  });

  it('is false for other links and nodes', () => {
    assert.ok(!isURL(link, '[Node.js](https://nodejs.org)'));
    assert.ok(!isURL({ ...link, type: 'paragraph' }, 'https://nodejs.org'));
  });
});

describe('findTypeEnd', () => {
  it('skips nested braces', () => {
    assert.equal(findTypeEnd('{a: {b: c}} d', 0), 11);
  });

  it('is `Infinity` when nothing closes the type', () => {
    assert.equal(findTypeEnd('{a: {b}', 0), Infinity);
  });
});

describe('findType', () => {
  it('finds the first type of a text', () => {
    const source = 'A {string} or {Buffer}';

    assert.deepEqual(findType(createText(source), source), {
      start: 2,
      end: 10,
    });
  });

  it('skips braces that hold no type', () => {
    const source = '{} ${a} {!b} {c}';

    assert.deepEqual(findType(createText(source), source), {
      start: 13,
      end: 16,
    });
  });

  it('ignores the types after the text', () => {
    assert.equal(findType(createText('{} '), '{} `a` {b}'), undefined);
    assert.equal(findType(createText('a '), 'a `b` {c}'), undefined);
  });
});

describe('getValueBefore', () => {
  it('counts the braces of a text that differs from its source', () => {
    const source = '{}   {}   {a} b';
    const text = createText('{} {} {a} b', 0, source.length);

    assert.equal(getValueBefore(text, source, 10), '{} {} ');
  });
});

describe('getValueAfter', () => {
  it('counts the braces of a text that differs from its source', () => {
    const source = '{}   {a}   {b}';
    const text = createText('{} {a} {b}', 0, source.length);

    assert.equal(getValueAfter(text, source, 8), ' {b}');
  });
});

describe('splitAtType', () => {
  it('splits a text around its type', () => {
    const source = 'A {string|URL} b';
    const text = createText(source);

    const nodes = splitAtType(text, text, { start: 2, end: 14 }, source);

    assert.deepEqual(
      nodes.map(({ type, value }) => [type, value]),
      [
        ['text', 'A '],
        ['typeAnnotation', 'string | URL'],
        ['text', ' b'],
      ]
    );
    assert.equal(nodes.at(-1).position.start.offset, 14);
  });

  it('leaves out empty texts', () => {
    const text = createText('{a}');

    const [type, ...rest] = splitAtType(
      text,
      text,
      { start: 0, end: 3 },
      '{a}'
    );

    assert.equal(type.type, 'typeAnnotation');
    assert.deepEqual(rest, []);
  });
});

describe('restoreTypes', () => {
  it('replaces every node a type spans', () => {
    const source = '{Array<string>} a';
    const tree = {
      type: 'root',
      children: [
        createText('{Array', 0),
        { ...createText('<string>', 6), type: 'html' },
        createText('} a', 14),
      ],
    };

    assert.ok(restoreTypes(tree, source));
    assert.deepEqual(
      tree.children.map(({ value }) => value),
      ['Array<string>', ' a']
    );
  });

  it('tells when a type overlaps other Markdown', () => {
    const tree = {
      type: 'root',
      children: [
        createText('{', 0),
        { ...createText('`} `', 1), type: 'inlineCode' },
      ],
    };

    assert.ok(!restoreTypes(tree, '{`} `'));
  });
});

describe('parseMarkdown', () => {
  it('parses a union', async () => {
    await assertMatchesMicromark('* `path` {string|Buffer} The path');
  });

  it('parses a generic, read as HTML', async () => {
    await assertMatchesMicromark('{Promise<Map<string, number>>} maps');
  });

  it('parses an array, read as a link', async () => {
    await assertMatchesMicromark('[link {string[]}](fs.md) and {[a, b]}');
  });

  it('parses underscores, read as emphasis', async () => {
    await assertMatchesMicromark('{_a_} and {snake_case_type}');
  });

  it('parses an escape', async () => {
    await assertMatchesMicromark('{string\\[]} and \\{string}');
  });

  it('parses nested braces', async () => {
    await assertMatchesMicromark('{Record<string, {a: number}>} maps');
  });

  it('parses code between its braces', async () => {
    await assertMatchesMicromark('{`a`|`b`}');
  });

  it('parses a table cell', async () => {
    await assertMatchesMicromark('| a |\n| - |\n| {string\\|null} |');
  });

  it('parses several lines', async () => {
    await assertMatchesMicromark(
      '* {Object}\n  * `a` {string|\n    number} The a'
    );
  });

  it('parses several lines of a block quote', async () => {
    await assertMatchesMicromark('> {string|\n> number} quoted');
  });

  it('parses a template literal', async () => {
    await assertMatchesMicromark('${a} and {b}');
  });

  it('parses braces that hold no type', async () => {
    await assertMatchesMicromark('{} and {!a} and { never closed');
  });

  it('parses braces of code and HTML', async () => {
    await assertMatchesMicromark('`{a}` and <b {c}> and\n\n```js\n{a}\n```');
  });

  it('parses braces of URLs', async () => {
    await assertMatchesMicromark(
      'https://nodejs.org/{a} and <https://nodejs.org/{b}> {c}'
    );
  });

  it('parses an annotation overlapping emphasis', async () => {
    await assertMatchesMicromark('**{a** b} and {c*d} e*');
  });

  it('parses an annotation overlapping code', async () => {
    await assertMatchesMicromark('{`} `{a}');
  });

  it('parses an annotation overlapping a paragraph', async () => {
    await assertMatchesMicromark('{a\n\nb}');
  });

  it('parses an entity standing for a brace', async () => {
    await assertMatchesMicromark('&#123;a} and {b}');
  });

  it('leaves it to micromark where satteri has no binary', async t => {
    const { mock } = t.mock.method(getProcessor('ast'), 'parse');

    await parseMarkdown('{string}');
    assert.equal(mock.callCount(), 0);

    t.mock.property(process, 'arch', 's390x');

    const elsewhere = await import('../parse.mjs?s390x');

    await elsewhere.parseMarkdown('{string}');
    assert.equal(mock.callCount(), 1);
  });

  it('gives an annotation the lines of its text', async () => {
    const tree = await parseMarkdown('# Title\n\nA {string}');
    const [, annotation] = tree.children[1].children;

    assert.equal(annotation.type, 'typeAnnotation');
    assert.equal(annotation.position.start.line, 3);
  });
});
