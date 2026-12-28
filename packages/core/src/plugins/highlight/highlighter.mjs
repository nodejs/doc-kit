import { endianness } from 'node:os';

import { createHighlighter as createTokenizer } from '@pierre/highlights/core';
import { langs as bundledLangs } from '@pierre/highlights/langs';
import { toHtml } from 'hast-util-to-html';

import { getMarkdownPlugins } from '#utils/markdown/plugins.mjs';

import { DEFAULT_THEMES, FALLBACK_LANGUAGE } from './constants.mjs';
import { renderCode } from './render.mjs';

/**
 * A syntax highlighter.
 *
 * @typedef {Awaited<ReturnType<typeof createHighlighter>>} SyntaxHighlighter
 */

/**
 * Splits code into lines of one plain token each.
 *
 * @param {string} code - The code
 * @returns {import('@pierre/highlights').TokensResult['tokens']}
 */
const toPlainTokens = code =>
  [...code.matchAll(/^.*$/gm)].map(({ 0: content, index }) => [
    { content, offset: index },
  ]);

/**
 * Creates a highlighter of every language Highlights bundles, with the given
 * options.
 *
 * @param {import('./rehype.mjs').HighlightOptions} [options] - The options
 */
export const createHighlighter = async ({
  langs = [],
  themes = DEFAULT_THEMES,
} = {}) => {
  // One theme alone is shown in both color schemes
  const { light = themes.dark, dark = themes.light } = themes;

  const tokenizer = await createTokenizer({
    langs: [...bundledLangs, ...langs],
    themes: [light, dark],
  });

  const loaded = new Set(tokenizer.getLoadedLanguages());

  /**
   * Resolves the language code is highlighted as, falling back to plain text
   * for unknown ones.
   *
   * @param {string} [lang] - The language
   */
  const resolveLanguage = (lang = FALLBACK_LANGUAGE) => {
    const language = lang.toLowerCase();

    return loaded.has(language) ? language : FALLBACK_LANGUAGE;
  };

  /**
   * Highlights code, returning its `<pre>` element.
   *
   * @param {string} code - The code
   * @param {string} [lang] - Its language
   * @param {Array<import('./render.mjs').CodeLink>} [links] - The links in it
   */
  const highlightToHast = (code, lang, links = []) => {
    // Highlights reads the memory of its wasm in the byte order of the
    // platform, so on big endian ones, code isn't highlighted
    const isSupported = endianness() === 'LE';

    const result = tokenizer.codeToTokens(isSupported ? code : '', {
      lang: resolveLanguage(lang),
      themes: { light, dark },
      // The colors follow the `color-scheme` of the page
      defaultColor: 'light-dark()',
    });

    const tokens = isSupported ? result.tokens : toPlainTokens(code);

    return renderCode({ ...result, tokens }, links);
  };

  /**
   * Highlights code, returning the inner HTML of its `<code>` element.
   *
   * @param {string} code - The code
   * @param {string} [lang] - Its language
   */
  const highlightToHtml = (code, lang) =>
    toHtml(highlightToHast(code, lang).children[0].children);

  return { resolveLanguage, highlightToHast, highlightToHtml };
};

/**
 * Gets the highlighter of a generator's Markdown pipeline, as loaded on the
 * current thread, to highlight code as the pipeline does.
 *
 * @param {string} generator - The name of the generator
 * @returns {SyntaxHighlighter}
 */
export const getHighlighter = generator => {
  const highlight = getMarkdownPlugins(generator).rehypePlugins.find(
    plugin => Array.isArray(plugin) && plugin[0].highlighter
  );

  if (!highlight) {
    throw new Error(
      `The Markdown pipeline of "${generator}" does not highlight code`
    );
  }

  return highlight[0].highlighter;
};
