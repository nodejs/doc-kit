import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '#generators/loader.mjs';
import { setConfig } from '#utils/configuration/index.mjs';

import { parseMarkdown } from '../parse.mjs';
import { loadMarkdownPlugins } from '../plugins.mjs';
import { getProcessor } from '../processor.mjs';

await setConfig({ target: ['ast'] });
await loadMarkdownPlugins(await loadGenerator('@doc-kit/core/ast'));

const samples = {
  'a union': '* `path` {string|Buffer} The path',
  'a generic, read as HTML': '{Promise<Map<string, number>>} maps',
  'an array, read as a link': '[link {string[]}](fs.md) and {[a, b]}',
  'underscores, read as emphasis': '{_a_} and {snake_case_type}',
  'an escape': '{string\\[]} and \\{string}',
  'nested braces': '{Record<string, {a: number}>} maps',
  'code between its braces': '{`a`|`b`}',
  'a table cell': '| a |\n| - |\n| {string\\|null} |',
  'several lines': '* {Object}\n  * `a` {string|\n    number} The a',
  'several lines of a block quote': '> {string|\n> number} quoted',
  'a template literal': '${a} and {b}',
  'braces that hold no type': '{} and {!a} and { never closed',
  'braces of code and HTML': '`{a}` and <b {c}> and\n\n```js\n{a}\n```',
  'braces of a URL': 'https://nodejs.org/{a} and <https://nodejs.org/{b}> {c}',
  'an annotation overlapping emphasis': '**{a** b} and {c*d} e*',
  'an annotation overlapping code': '{`} `{a}',
  'an annotation overlapping a paragraph': '{a\n\nb}',
  'an entity standing for a brace': '&#123;a} and {b}',
};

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

describe('parseMarkdown', () => {
  for (const [name, source] of Object.entries(samples)) {
    it(`parses ${name} as micromark does`, () => {
      assert.deepEqual(
        comparable(parseMarkdown(source)),
        comparable(getProcessor('ast').parse(source))
      );
    });
  }

  it('gives an annotation the lines of its text', () => {
    const [, paragraph] = parseMarkdown('# Title\n\nA {string}').children;
    const [, annotation] = paragraph.children;

    assert.equal(annotation.type, 'typeAnnotation');
    assert.equal(annotation.position.start.line, 3);
  });
});
