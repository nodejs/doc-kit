import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { u } from 'unist-builder';

import { loadGenerator } from '#generators/loader.mjs';
import { loadMarkdownPlugins } from '#utils/markdown/plugins.mjs';

import { blocksToMarkdown, extractExamples } from '../markdown.mjs';

// Markdown is serialised with the pipeline of `json`
await loadMarkdownPlugins(
  await loadGenerator(import.meta.resolve('../../index.mjs'))
);

describe('blocksToMarkdown', () => {
  it('serialises blocks, type annotations included', () => {
    const nodes = [
      u('paragraph', [
        u('text', 'Returns a '),
        u('typeAnnotation', { value: 'Promise<string>' }),
        u('text', '.'),
      ]),
      u('code', { lang: 'js' }, 'foo();'),
    ];

    assert.equal(
      blocksToMarkdown(nodes),
      'Returns a {Promise<string>}.\n\n```js\nfoo();\n```'
    );
  });

  it('escapes the bars of a union type in a table cell', () => {
    const cell = children => u('tableCell', children);
    const table = u('table', [
      u('tableRow', [cell([u('text', 'Type')])]),
      u('tableRow', [cell([u('typeAnnotation', { value: 'string | null' })])]),
    ]);

    assert.equal(
      blocksToMarkdown([table]).split('\n').at(-1),
      '| {string \\| null} |'
    );
  });

  it('is empty without nodes', () => {
    assert.equal(blocksToMarkdown([]), '');
  });
});

describe('extractExamples', () => {
  it('collects fenced code blocks in order, with their info string', () => {
    const nodes = [
      u('paragraph', [u('text', 'Text')]),
      u('code', { lang: 'mjs', meta: 'displayName="ESM"' }, 'import x;'),
      u('blockquote', [u('code', { lang: null, meta: null }, 'plain')]),
    ];

    assert.deepEqual(extractExamples(nodes), [
      { language: 'mjs', displayName: 'ESM', code: 'import x;' },
      { language: null, displayName: null, code: 'plain' },
    ]);
  });
});
