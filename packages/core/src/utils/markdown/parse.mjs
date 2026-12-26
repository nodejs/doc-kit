import { createRequire } from 'node:module';

import getConfig from '#utils/configuration/index.mjs';

import * as constants from './constants.mjs';
import { getProcessor } from './processor.mjs';

// A Markdown parser written in Rust. It is required, as TypeScript would load
// its types on an import, and they clash with the MDX ones
export const { markdownToMdast } = createRequire(import.meta.url)('satteri');

/**
 * Parses a Markdown document, not an MDX one. With remark plugins configured,
 * micromark parses it, as they may extend its syntax.
 *
 * @param {string} source
 * @returns {import('mdast').Root}
 */
export const parseMarkdown = source => {
  const { remarkPlugins } = getConfig('ast').markdown;

  return remarkPlugins.length > 0
    ? getProcessor('ast').parse(source)
    : markdownToMdast(source, { features: constants.GFM_FEATURES });
};
