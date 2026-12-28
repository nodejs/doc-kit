import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadGenerator } from '@doc-kit/core/generators/loader.mjs';
import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';
import { loadMarkdownPlugins } from '@doc-kit/core/utils/markdown/plugins.mjs';

import { renderAsJSX } from '../render.mjs';

await setConfig({ target: ['@doc-kit/generator-react/jsx-ast'] });

const generator = await loadGenerator('@doc-kit/generator-react/jsx-ast');

await loadMarkdownPlugins(generator);

const text = value => [{ type: 'text', value }];

describe('renderAsJSX', () => {
  it('renders the same nodes every time', () => {
    assert.notEqual(renderAsJSX(text('a')), renderAsJSX(text('a')));
  });

  describe('with `memoize`', () => {
    it('renders the same as without it', () => {
      assert.deepEqual(
        renderAsJSX(text('a'), { memoize: true }),
        renderAsJSX(text('a'))
      );
    });

    it('renders the same nodes once', () => {
      const rendered = renderAsJSX(text('a'), { memoize: true });

      assert.equal(renderAsJSX(text('a'), { memoize: true }), rendered);
      assert.notEqual(renderAsJSX(text('b'), { memoize: true }), rendered);
    });

    it('renders them again once the plugins change', async () => {
      const rendered = renderAsJSX(text('a'), { memoize: true });

      await loadMarkdownPlugins(generator, { rehypePlugins: [] });

      assert.notEqual(renderAsJSX(text('a'), { memoize: true }), rendered);
    });
  });
});
