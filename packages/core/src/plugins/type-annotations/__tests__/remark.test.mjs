import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkStringify from 'remark-stringify';
import { unified } from 'unified';
import { selectAll } from 'unist-util-select';

import remarkTypeAnnotations from '../remark.mjs';

const processor = unified()
  .use(remarkParse)
  .use(remarkTypeAnnotations)
  .use(remarkGfm)
  .use(remarkStringify);

const annotationsIn = markdown =>
  selectAll('typeAnnotation', processor.parse(markdown));

const valuesIn = markdown => annotationsIn(markdown).map(node => node.value);

describe('remarkTypeAnnotations', () => {
  it('parses a simple annotation in prose', () => {
    assert.deepEqual(valuesIn('A {string} here.'), ['string']);
  });

  it('parses multiple annotations in one paragraph', () => {
    assert.deepEqual(valuesIn('{string} and {Buffer|Blob} and {integer}'), [
      'string',
      'Buffer | Blob',
      'integer',
    ]);
  });

  it('spaces union separators, without touching `||`', () => {
    assert.deepEqual(valuesIn('Takes {string|URL} or {string  |  URL}.'), [
      'string | URL',
      'string | URL',
    ]);
    assert.deepEqual(valuesIn("Defaults to {req.url || '/'}."), [
      "req.url || '/'",
    ]);
  });

  it('supports nested braces (object literal types)', () => {
    assert.deepEqual(valuesIn('Takes {Record<string, {a: number}>} maps.'), [
      'Record<string, {a: number}>',
    ]);
  });

  it('supports generics with angle brackets', () => {
    assert.deepEqual(valuesIn('Returns {Promise<string>} always.'), [
      'Promise<string>',
    ]);
  });

  it('supports arrow function types', () => {
    assert.deepEqual(valuesIn('A {(err: Error) => void} callback.'), [
      '(err: Error) => void',
    ]);
  });

  it('decodes legacy character escapes', () => {
    assert.deepEqual(valuesIn('An array {string\\[]} of them.'), ['string[]']);
  });

  it('decodes escaped pipes inside GFM table cells', () => {
    const markdown = [
      '| Option | Type |',
      '| ------ | ---- |',
      '| `flag` | {string\\|number} |',
    ].join('\n');

    assert.deepEqual(valuesIn(markdown), ['string | number']);
  });

  it('normalizes interior line breaks to spaces', () => {
    assert.deepEqual(valuesIn('Some {string |\nBuffer} union.'), [
      'string | Buffer',
    ]);
  });

  it('does not match an escaped opening brace', () => {
    assert.deepEqual(valuesIn('Literal \\{not a type} braces.'), []);
  });

  it('does not match template literal prose (`${...}`)', () => {
    assert.deepEqual(valuesIn('Use ${foo} for interpolation.'), []);
  });

  it('does not match empty braces', () => {
    assert.deepEqual(valuesIn('An empty {} object.'), []);
  });

  it('does not match prose that cannot start a type', () => {
    const markdown = 'and code points U+007B ({), and U+007D (}).';

    assert.deepEqual(valuesIn(markdown), []);
    assert.deepEqual(
      selectAll('text', processor.parse(markdown)).map(node => node.value),
      [markdown]
    );
  });

  it('matches an annotation opened directly after punctuation', () => {
    assert.deepEqual(valuesIn('In batches ({Uint8Array\\[]} per iteration).'), [
      'Uint8Array[]',
    ]);
    assert.deepEqual(
      valuesIn('* `maxSessionMemory`{number} Sets the maximum'),
      ['number']
    );
  });

  it('matches types opening with an operator or an escape', () => {
    assert.deepEqual(valuesIn('A {-1 | 0 | 1} literal.'), ['-1 | 0 | 1']);
    assert.deepEqual(valuesIn('An {\\[]} array.'), ['[]']);
  });

  it('allows leading whitespace inside the braces', () => {
    assert.deepEqual(valuesIn('Headers { string | URL | Object } here.'), [
      'string | URL | Object',
    ]);
  });

  it('leaves an unbalanced brace as literal text', () => {
    const tree = processor.parse('An { unclosed brace.');

    assert.deepEqual(selectAll('typeAnnotation', tree), []);
    assert.match(
      selectAll('text', tree)
        .map(node => node.value)
        .join(''),
      /\{ unclosed brace\./
    );
  });

  it('does not match inside code spans', () => {
    assert.deepEqual(valuesIn('Use `{string}` literally.'), []);
  });

  it('does not match inside fenced code blocks', () => {
    assert.deepEqual(valuesIn('```js\nconst a = {string: 1};\n```'), []);
  });

  it('consumes URLs in braces as (invalid) annotations', () => {
    // "ANYTHING within {} is a Type" — this parses but won't be valid TS
    assert.deepEqual(valuesIn('See {http://example.com} for more.'), [
      'http://example.com',
    ]);
  });

  it('parses annotations inside emphasis and headings', () => {
    assert.deepEqual(valuesIn('_a {string} inside_\n\n## Head {integer}'), [
      'string',
      'integer',
    ]);
  });

  it('keeps Markdown syntax within types out of the parser', () => {
    assert.deepEqual(valuesIn('{Array<*>} and {Foo<*>}'), [
      'Array<*>',
      'Foo<*>',
    ]);
  });

  it('finds types next to links found in text', () => {
    assert.deepEqual(
      valuesIn('See [the docs at https://a.b/c] for {string}.'),
      ['string']
    );
  });

  it('finds types after code and an entity', () => {
    assert.deepEqual(valuesIn('Use `x` or &#123; then {string} and {Buffer}'), [
      'string',
      'Buffer',
    ]);
  });

  it('finds types in a file with a byte order mark', () => {
    assert.deepEqual(valuesIn('\ufeffTakes {string}.'), ['string']);
  });

  it('gives an annotation the position of its braces', () => {
    const [annotation] = annotationsIn('# Title\n\nA {string} here.');

    assert.deepEqual(annotation.position, {
      start: { line: 3, column: 3, offset: 11 },
      end: { line: 3, column: 11, offset: 19 },
    });
  });

  it('finds types in the text of a link', () => {
    assert.deepEqual(valuesIn('[{string}](https://a.b/{string})'), ['string']);
  });

  it('does not take a `>` in braces for a block quote', () => {
    assert.deepEqual(valuesIn('{>a} and {> a}'), []);
  });

  it('finds types that wrap after a line break', () => {
    assert.deepEqual(valuesIn('A {string |  \nBuffer} union.'), [
      'string | Buffer',
    ]);
    assert.equal(valuesIn('A {string |\\\nBuffer} union.').length, 1);
  });

  it("leaves the document's own brackets as they are", () => {
    const tree = processor.parse('A {string} and \u2e28text\u2e29.');

    assert.deepEqual(
      selectAll('text', tree).map(node => node.value),
      ['A ', ' and \u2e28text\u2e29.']
    );
  });

  it('keeps a reference named like a type', () => {
    const tree = processor.parse('[{string}]\n\n[{string}]: https://a.b');

    assert.equal(selectAll('linkReference', tree).length, 1);
  });

  it('leaves nothing hidden outside of texts', () => {
    const sources = [
      '{a} [https://a.b/{b: {c}}',
      '[{a}]: https://a.b\ntitle {b}\n---',
    ];

    for (const source of sources) {
      const tree = JSON.stringify(processor.parse(source));

      assert.doesNotMatch(tree, /[\ue000-\ue07f\u2e28\u2e29]/, source);
    }
  });

  it('finds types after code blocks', () => {
    const blocks = [
      '```js\nlet a = `{b}`;\n````',
      '~~~\nif (a) {\n~~~',
      '    if (a) { `',
    ];

    for (const block of blocks) {
      assert.deepEqual(valuesIn(`${block}\n\nA {string} }`), ['string'], block);
    }
  });

  it('keeps the blocks that braces would span', () => {
    const tree = processor.parse('- {a\n- b} c\n\n# {d\n# e} f');

    assert.deepEqual(
      tree.children.map(({ type }) => type),
      ['list', 'heading', 'heading']
    );
  });

  it('does not match inside bare URLs', () => {
    assert.deepEqual(
      valuesIn('https://nodejs.org/{a} and <https://nodejs.org/{b}> {string}'),
      ['string']
    );
  });

  it('round-trips through stringify', () => {
    const output = processor.stringify(
      processor.parse('Returns: {Promise<Buffer|string>} on success.')
    );

    assert.match(output, /\{Promise<Buffer \| string>\}/);
  });
});
