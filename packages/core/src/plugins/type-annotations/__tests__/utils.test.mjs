import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  annotateText,
  findType,
  findTypeEnd,
  getValueAfter,
  getValueBefore,
  hasSourceBraces,
  isTypeOpening,
  isURL,
  normalizeType,
  splitAtType,
} from '../utils.mjs';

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

describe('hasSourceBraces', () => {
  it('is true for a text with the braces of its source', () => {
    assert.ok(hasSourceBraces(createText('a {b}'), 'a {b}'));
    assert.ok(hasSourceBraces(createText('{a}', 0, 4), '\\{a}'));
  });

  it('is false when an entity stands for a brace', () => {
    assert.ok(!hasSourceBraces(createText('{a}', 0, 8), '&#123;a}'));
  });
});

describe('isTypeOpening', () => {
  it('is true before what a type can start with', () => {
    for (const source of ['{string}', '{ -1 }', '{\n[a]}', '{é}', "{'a'}"]) {
      assert.ok(isTypeOpening(source, 0), source);
    }
  });

  it('looks past the markers of a block quote', () => {
    assert.ok(isTypeOpening('{\n> string}', 0));
  });

  it('is false for prose, `{}`, escapes, and template literals', () => {
    for (const source of ['{}', '{!a}', '{), and}', '{']) {
      assert.ok(!isTypeOpening(source, 0), source);
    }

    assert.ok(!isTypeOpening('\\{a}', 1));
    assert.ok(isTypeOpening('\\\\{a}', 2));
    assert.ok(!isTypeOpening('${a}', 1));
  });
});

describe('findType', () => {
  it('finds the first type of a text', () => {
    const source = 'A {string} or {Buffer}';

    assert.deepEqual(findType([createText(source)], source), {
      start: 2,
      end: 10,
      last: 0,
    });
  });

  it('skips braces that hold no type, or never close', () => {
    const source = '{} ${a} {!b} { a {c}';

    assert.deepEqual(findType([createText(source)], source), {
      start: 17,
      end: 20,
      last: 0,
    });
  });

  it('finds a type that spans several nodes', () => {
    const source = '{Array<string>} a';
    const nodes = [
      createText('{Array', 0),
      { ...createText('<string>', 6), type: 'html' },
      createText('} a', 14),
    ];

    assert.deepEqual(findType(nodes, source), { start: 0, end: 15, last: 2 });
  });

  it('skips a type that closes within another node', () => {
    const nodes = [
      createText('{', 0),
      { ...createText('`} `', 1), type: 'inlineCode' },
    ];

    assert.equal(findType(nodes, '{`} `'), undefined);
  });

  it('ignores the types after the text', () => {
    const nodes = [createText('a '), createText(' {c}', 5)];

    assert.equal(findType(nodes, 'a `b` {c}'), undefined);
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

describe('annotateText', () => {
  it('replaces the nodes a type spans, and gives the index after it', () => {
    const source = 'A {Array<string>} b';
    const text = createText('A {Array');
    const parent = {
      type: 'paragraph',
      children: [
        text,
        { ...createText('<string>', 8), type: 'html' },
        createText('} b', 16),
      ],
    };

    assert.equal(annotateText(text, 0, parent, source), 2);
    assert.deepEqual(
      parent.children.map(({ value }) => value),
      ['A ', 'Array<string>', ' b']
    );
  });

  it('leaves a text without types as it is', () => {
    const text = createText('A {} b');
    const parent = { type: 'paragraph', children: [text] };

    assert.equal(annotateText(text, 0, parent, 'A {} b'), 1);
    assert.deepEqual(parent.children, [text]);
  });
});

describe('normalizeType', () => {
  it('puts a type on one line, unescaped, with spaced separators', () => {
    assert.equal(
      normalizeType(' string\\[]|\n  > Buffer '),
      'string[] | Buffer'
    );
  });

  it('leaves `||` alone', () => {
    assert.equal(normalizeType("a || '/'"), "a || '/'");
  });
});
