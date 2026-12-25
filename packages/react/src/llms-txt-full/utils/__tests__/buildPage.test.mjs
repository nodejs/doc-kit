import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '@doc-kit/core/generators/loader.mjs';
import { loadMarkdownPlugins } from '@doc-kit/core/utils/markdown/plugins.mjs';
import { u } from 'unist-builder';

import { buildPage } from '../buildPage.mjs';

// Pages are serialised with the pipeline of `llms-txt-full`
await loadMarkdownPlugins(
  await loadGenerator(import.meta.resolve('../../index.mjs'))
);

describe('buildPage', () => {
  it('joins the content of the entries, in order', () => {
    const entries = ['First.', 'Second.'].map(text => ({
      content: u('root', [u('paragraph', [u('text', text)])]),
    }));

    assert.equal(buildPage(entries), 'First.\n\nSecond.\n');
  });

  it('serialises type annotations back to Markdown', () => {
    const content = u('root', [
      u('paragraph', [
        u('text', 'Returns a '),
        u('typeAnnotation', { value: 'Promise<string>' }),
        u('text', '.'),
      ]),
    ]);

    assert.equal(buildPage([{ content }]), 'Returns a {Promise<string>}.\n');
  });

  it('serialises the JSX of MDX pages', () => {
    const content = u('root', [
      u('mdxJsxFlowElement', { name: 'Foo', attributes: [] }, []),
    ]);

    assert.equal(buildPage([{ content, mdx: true }]), '<Foo />\n');
  });
});
