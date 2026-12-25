import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '@doc-kit/core/generators/loader.mjs';
import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';
import { loadMarkdownPlugins } from '@doc-kit/core/utils/markdown/plugins.mjs';
import { u } from 'unist-builder';

import { generate, processChunk } from '../generate.mjs';

const config = await setConfig({ target: ['llms-txt-full'] });

// Pages are serialised with the pipeline of `llms-txt-full`
await loadMarkdownPlugins(
  await loadGenerator(import.meta.resolve('../index.mjs'))
);

const entry = (path, text, extra = {}) => ({
  path,
  content: u('root', [u('paragraph', [u('text', text)])]),
  ...extra,
});

const worker = {
  async *stream(pages) {
    const chunk = await processChunk(pages, [...pages.keys()]);

    yield chunk;
  },
};

describe('llms-txt-full', () => {
  it('joins every page, after its URL, except the synthetic ones', async () => {
    config['llms-txt-full'].baseURL = 'https://example.com';
    config['llms-txt-full'].output = undefined;

    const full = await generate(
      [
        entry('/a', 'First.'),
        entry('/b', 'Other.'),
        entry('/a', 'Second.'),
        entry('/all', 'All.', { synthetic: true }),
      ],
      worker
    );

    assert.equal(
      full,
      '---\nurl: https://example.com/a.md\n---\nFirst.\n\nSecond.\n\n' +
        '---\nurl: https://example.com/b.md\n---\nOther.\n'
    );
  });

  it('serialises type annotations back to Markdown', async () => {
    const content = u('root', [
      u('paragraph', [
        u('text', 'Returns a '),
        u('typeAnnotation', { value: 'Promise<string>' }),
        u('text', '.'),
      ]),
    ]);

    const [page] = await processChunk([[{ path: '/a', content }]], [0]);

    assert.match(page, /\nReturns a \{Promise<string>\}\.\n$/);
  });

  it('serialises the JSX of MDX pages', async () => {
    const content = u('root', [
      u('mdxJsxFlowElement', { name: 'Foo', attributes: [] }, []),
    ]);

    const [page] = await processChunk(
      [[{ path: '/a', content, mdx: true }]],
      [0]
    );

    assert.match(page, /\n<Foo \/>\n$/);
  });
});
