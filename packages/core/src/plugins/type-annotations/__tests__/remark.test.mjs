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

/**
 * Parses Markdown, and runs the plugin on its tree.
 *
 * @param {string} markdown
 */
const parse = markdown =>
  processor.runSync(processor.parse(markdown), markdown);

const annotationsIn = markdown => selectAll('typeAnnotation', parse(markdown));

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
      selectAll('text', parse(markdown)).map(node => node.value),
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
    const tree = parse('An { unclosed brace.');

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

  it('leaves a URL in braces as a link', () => {
    assert.deepEqual(valuesIn('See {http://example.com} for more.'), []);
  });

  it('parses annotations inside emphasis and headings', () => {
    assert.deepEqual(valuesIn('_a {string} inside_\n\n## Head {integer}'), [
      'string',
      'integer',
    ]);
  });

  it('takes braces that an entity stands for as text', () => {
    assert.deepEqual(valuesIn('Literal &#123;string} braces.'), []);
  });

  it('takes a type overlapping other Markdown as text', () => {
    assert.deepEqual(valuesIn('**{string** | Buffer}'), []);
  });

  it('does not match inside bare URLs', () => {
    assert.deepEqual(
      valuesIn('https://nodejs.org/{a} and <https://nodejs.org/{b}> {string}'),
      ['string']
    );
  });

  it('matches a type wrapped over the lines of a block quote', () => {
    assert.deepEqual(valuesIn('> A {string |\n> Buffer} union.'), [
      'string | Buffer',
    ]);
  });

  it('gives an annotation the lines of its text', () => {
    const [annotation] = annotationsIn('# Title\n\nA {string} here.');

    assert.equal(annotation.position.start.line, 3);
  });

  it('round-trips through stringify', () => {
    const output = processor.stringify(
      parse('Returns: {Promise<Buffer|string>} on success.')
    );

    assert.match(output, /\{Promise<Buffer \| string>\}/);
  });
});
