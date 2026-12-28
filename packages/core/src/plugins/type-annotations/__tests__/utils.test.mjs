import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { selectAll } from 'unist-util-select';

import { parseDocument } from '#utils/markdown/parse.mjs';
import { stringify } from '#utils/markdown/stringify.mjs';

import { parseWithTypes } from '../utils.mjs';

const parse = markdown => parseWithTypes(markdown, parseDocument);

const annotationsIn = async markdown =>
  selectAll('typeAnnotation', await parse(markdown));

const valuesIn = async markdown => {
  const annotations = await annotationsIn(markdown);

  return annotations.map(node => node.value);
};

describe('parseWithTypes', () => {
  it('supports the nodes that plugins add', async () => {
    const plugin = {
      name: 'add-paragraph',
      /**
       * Adds a paragraph, which has no position.
       */
      heading: (node, context) =>
        context.insertAfter(node, {
          type: 'paragraph',
          children: [{ type: 'text', value: 'Added' }],
        }),
    };

    const { children } = await parseWithTypes(
      '# A\n\nTakes {string}.',
      source => parseDocument(source, { mdastPlugins: [plugin] })
    );

    assert.deepEqual(
      children.map(({ type }) => type),
      ['heading', 'paragraph', 'paragraph']
    );
    assert.equal(children[2].children[1].type, 'typeAnnotation');
  });

  it('parses a simple annotation in prose', async () => {
    assert.deepEqual(await valuesIn('A {string} here.'), ['string']);
  });

  it('parses multiple annotations in one paragraph', async () => {
    assert.deepEqual(
      await valuesIn('{string} and {Buffer|Blob} and {integer}'),
      ['string', 'Buffer | Blob', 'integer']
    );
  });

  it('spaces union separators, without touching `||`', async () => {
    assert.deepEqual(
      await valuesIn('Takes {string|URL} or {string  |  URL}.'),
      ['string | URL', 'string | URL']
    );
    assert.deepEqual(await valuesIn("Defaults to {req.url || '/'}."), [
      "req.url || '/'",
    ]);
  });

  it('supports nested braces (object literal types)', async () => {
    assert.deepEqual(
      await valuesIn('Takes {Record<string, {a: number}>} maps.'),
      ['Record<string, {a: number}>']
    );
  });

  it('supports generics with angle brackets', async () => {
    assert.deepEqual(await valuesIn('Returns {Promise<string>} always.'), [
      'Promise<string>',
    ]);
  });

  it('supports arrow function types', async () => {
    assert.deepEqual(await valuesIn('A {(err: Error) => void} callback.'), [
      '(err: Error) => void',
    ]);
  });

  it('decodes legacy character escapes', async () => {
    assert.deepEqual(await valuesIn('An array {string\\[]} of them.'), [
      'string[]',
    ]);
  });

  it('decodes escaped pipes inside GFM table cells', async () => {
    const markdown = [
      '| Option | Type |',
      '| ------ | ---- |',
      '| `flag` | {string\\|number} |',
    ].join('\n');

    assert.deepEqual(await valuesIn(markdown), ['string | number']);
  });

  it('normalizes interior line breaks to spaces', async () => {
    assert.deepEqual(await valuesIn('Some {string |\nBuffer} union.'), [
      'string | Buffer',
    ]);
  });

  it('does not match an escaped opening brace', async () => {
    assert.deepEqual(await valuesIn('Literal \\{not a type} braces.'), []);
  });

  it('does not match template literal prose (`${...}`)', async () => {
    assert.deepEqual(await valuesIn('Use ${foo} for interpolation.'), []);
  });

  it('does not match empty braces', async () => {
    assert.deepEqual(await valuesIn('An empty {} object.'), []);
  });

  it('does not match prose that cannot start a type', async () => {
    const markdown = 'and code points U+007B ({), and U+007D (}).';

    assert.deepEqual(await valuesIn(markdown), []);
    assert.deepEqual(
      selectAll('text', await parse(markdown)).map(node => node.value),
      [markdown]
    );
  });

  it('matches an annotation opened directly after punctuation', async () => {
    assert.deepEqual(
      await valuesIn('In batches ({Uint8Array\\[]} per iteration).'),
      ['Uint8Array[]']
    );
    assert.deepEqual(
      await valuesIn('* `maxSessionMemory`{number} Sets the maximum'),
      ['number']
    );
  });

  it('matches types opening with an operator or an escape', async () => {
    assert.deepEqual(await valuesIn('A {-1 | 0 | 1} literal.'), ['-1 | 0 | 1']);
    assert.deepEqual(await valuesIn('An {\\[]} array.'), ['[]']);
  });

  it('allows leading whitespace inside the braces', async () => {
    assert.deepEqual(
      await valuesIn('Headers { string | URL | Object } here.'),
      ['string | URL | Object']
    );
  });

  it('leaves an unbalanced brace as literal text', async () => {
    const tree = await parse('An { unclosed brace.');

    assert.deepEqual(selectAll('typeAnnotation', tree), []);
    assert.match(
      selectAll('text', tree)
        .map(node => node.value)
        .join(''),
      /\{ unclosed brace\./
    );
  });

  it('does not match inside code spans', async () => {
    assert.deepEqual(await valuesIn('Use `{string}` literally.'), []);
  });

  it('does not match inside fenced code blocks', async () => {
    assert.deepEqual(await valuesIn('```js\nconst a = {string: 1};\n```'), []);
  });

  it('consumes URLs in braces as (invalid) annotations', async () => {
    // "ANYTHING within {} is a Type" — this parses but won't be valid TS
    assert.deepEqual(await valuesIn('See {http://example.com} for more.'), [
      'http://example.com',
    ]);
  });

  it('parses annotations inside emphasis and headings', async () => {
    assert.deepEqual(
      await valuesIn('_a {string} inside_\n\n## Head {integer}'),
      ['string', 'integer']
    );
  });

  it('keeps Markdown syntax within types out of the parser', async () => {
    assert.deepEqual(await valuesIn('{Array<*>} and {Foo<*>}'), [
      'Array<*>',
      'Foo<*>',
    ]);
  });

  it('finds types next to links found in text', async () => {
    assert.deepEqual(
      await valuesIn('See [the docs at https://a.b/c] for {string}.'),
      ['string']
    );
  });

  it('finds types after code and an entity', async () => {
    assert.deepEqual(
      await valuesIn('Use `x` or &#123; then {string} and {Buffer}'),
      ['string', 'Buffer']
    );
  });

  it('finds types in a file with a byte order mark', async () => {
    assert.deepEqual(await valuesIn('\ufeffTakes {string}.'), ['string']);
  });

  it('gives an annotation the position of its braces', async () => {
    const [annotation] = await annotationsIn('# Title\n\nA {string} here.');

    assert.deepEqual(annotation.position, {
      start: { line: 3, column: 3, offset: 11 },
      end: { line: 3, column: 11, offset: 19 },
    });
  });

  it('finds types in the text of a link', async () => {
    assert.deepEqual(await valuesIn('[{string}](https://a.b/{string})'), [
      'string',
    ]);
  });

  it('does not take a `>` in braces for a block quote', async () => {
    assert.deepEqual(await valuesIn('{>a} and {> a}'), []);
  });

  it('finds types that wrap after a line break', async () => {
    assert.deepEqual(await valuesIn('A {string |  \nBuffer} union.'), [
      'string | Buffer',
    ]);

    const values = await valuesIn('A {string |\\\nBuffer} union.');

    assert.equal(values.length, 1);
  });

  it("leaves the document's own brackets as they are", async () => {
    const tree = await parse('A {string} and \u2e28text\u2e29.');

    assert.deepEqual(
      selectAll('text', tree).map(node => node.value),
      ['A ', ' and \u2e28text\u2e29.']
    );
  });

  it('keeps a reference named like a type', async () => {
    const tree = await parse('[{string}]\n\n[{string}]: https://a.b');

    assert.equal(selectAll('linkReference', tree).length, 1);
  });

  it('leaves nothing hidden outside of texts', async () => {
    const sources = [
      '{a} [https://a.b/{b: {c}}',
      '[{a}]: https://a.b\ntitle {b}\n---',
    ];

    for (const source of sources) {
      const tree = JSON.stringify(await parse(source));

      assert.doesNotMatch(tree, /[\ue000-\ue07f\u2e28\u2e29]/, source);
    }
  });

  it('finds types after code blocks', async () => {
    const blocks = [
      '```js\nlet a = `{b}`;\n````',
      '~~~\nif (a) {\n~~~',
      '    if (a) { `',
    ];

    for (const block of blocks) {
      assert.deepEqual(
        await valuesIn(`${block}\n\nA {string} }`),
        ['string'],
        block
      );
    }
  });

  it('keeps the blocks that braces would span', async () => {
    const tree = await parse('- {a\n- b} c\n\n# {d\n# e} f');

    assert.deepEqual(
      tree.children.map(({ type }) => type),
      ['list', 'heading', 'heading']
    );
  });

  it('does not match inside bare URLs', async () => {
    assert.deepEqual(
      await valuesIn(
        'https://nodejs.org/{a} and <https://nodejs.org/{b}> {string}'
      ),
      ['string']
    );
  });

  it('round-trips through stringify', async () => {
    const output = stringify(
      await parse('Returns: {Promise<Buffer|string>} on success.')
    );

    assert.match(output, /\{Promise<Buffer \| string>\}/);
  });
});
