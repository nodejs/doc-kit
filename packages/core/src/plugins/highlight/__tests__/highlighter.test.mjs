import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import ini from '@pierre/highlights/langs/ini';
import githubDark from '@pierre/highlights/themes/github-dark';
import githubLight from '@pierre/highlights/themes/github-light';

import { loadMarkdownPlugins } from '#utils/markdown/plugins.mjs';

import { createHighlighter, getHighlighter } from '../highlighter.mjs';

// INI's lexer, under a name no other has
const conf = { ...ini, aliases: { conf: ini.aliases.ini } };

describe('createHighlighter', () => {
  it('highlights in the default themes', async () => {
    const { highlightToHtml } = await createHighlighter();

    assert.equal(
      highlightToHtml('// a < b', 'js'),
      '<span class="line"><span style="color: light-dark(#59636e, #707e99)">// a &#x3C; b</span></span>'
    );
  });

  it('takes more languages', async () => {
    const { resolveLanguage, highlightToHtml } = await createHighlighter({
      langs: [conf],
    });

    assert.equal(resolveLanguage('conf'), 'conf');
    assert.equal(
      highlightToHtml('[section]', 'conf'),
      highlightToHtml('[section]', 'ini')
    );
  });

  for (const [scheme, theme] of [
    ['light', githubLight],
    ['dark', githubDark],
  ]) {
    it(`highlights in the ${scheme} theme alone in both color schemes`, async () => {
      const { highlightToHtml } = await createHighlighter({
        themes: { [scheme]: theme },
      });

      const html = highlightToHtml('const on = 1', 'ts');

      assert.match(html, /style="color: #/);
      assert.doesNotMatch(html, /light-dark/);
    });
  }

  it('resolves languages by any of their names, in any case', async () => {
    const { resolveLanguage } = await createHighlighter();

    assert.equal(resolveLanguage('Python'), 'python');
    assert.equal(resolveLanguage('unknown'), 'text');
    assert.equal(resolveLanguage(undefined), 'text');
  });
});

describe('getHighlighter', () => {
  const plugin = import.meta.resolve('../rehype.mjs');

  it('gives the highlighter of the highlighting plugin of a pipeline', async () => {
    await loadMarkdownPlugins(
      { name: 'highlighting', markdown: { rehypePlugins: [plugin] } },
      { rehypePlugins: [[plugin, { langs: [conf] }]] }
    );

    assert.equal(
      getHighlighter('highlighting').resolveLanguage('conf'),
      'conf'
    );
  });

  it('throws for a pipeline not highlighting code', async () => {
    await loadMarkdownPlugins({
      name: 'plain',
      markdown: { rehypePlugins: ['...'] },
    });

    assert.throws(() => getHighlighter('plain'), {
      message: 'The Markdown pipeline of "plain" does not highlight code',
    });
  });
});
