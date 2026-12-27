import rehypeShikiji from '@node-core/rehype-shiki/plugin';

import { createHighlighter } from './highlighter.mjs';
import { validateOptions } from './validation.mjs';

/** @typedef {import('valibot').InferInput<typeof import('./validation.mjs').shikiSchema>} ShikiOptions */

/**
 * Loads the rehype plugin highlighting code blocks with Shiki, in every
 * language it bundles. The plugin exposes its highlighter as `highlighter`
 * (see `getHighlighter`).
 *
 * @param {ShikiOptions} [options] - The options
 * @returns {Promise<import('unified').Plugin & { highlighter: import('./highlighter.mjs').SyntaxHighlighter }>}
 */
export async function load(options) {
  validateOptions(options, 'options of the Shiki plugin');

  const highlighter = await createHighlighter(options);
  const transformer = await rehypeShikiji({ highlighter });

  /**
   * Highlights the code blocks of a tree.
   */
  const shiki = () => transformer;

  shiki.highlighter = highlighter;

  return shiki;
}
