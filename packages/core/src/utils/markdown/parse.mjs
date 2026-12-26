import getConfig from '#utils/configuration/index.mjs';
import { supportsRustTooling } from '#utils/platform/index.mjs';

import * as constants from './constants.mjs';
import { getProcessor } from './processor.mjs';

// A Markdown parser written in Rust
const satteriPromise = supportsRustTooling()
  ? import('satteri')
  : Promise.resolve();

/**
 * Parses Markdown, not MDX, with satteri. micromark parses it instead where
 * satteri has no binary, and with remark plugins configured, which may extend
 * its syntax.
 *
 * @param {string} source
 * @returns {Promise<import('mdast').Root>}
 */
export const parseMarkdown = async source => {
  const { remarkPlugins } = getConfig('ast').markdown;
  const satteri = await satteriPromise;

  if (!satteri || remarkPlugins.length > 0) {
    return getProcessor('ast').parse(source);
  }

  return satteri.markdownToMdast(source, {
    features: constants.SATTERI_FEATURES,
  });
};
