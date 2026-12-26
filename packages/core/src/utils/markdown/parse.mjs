import getConfig from '#utils/configuration/index.mjs';
import { supportsRustTooling } from '#utils/platform/index.mjs';

import * as constants from './constants.mjs';
import { getProcessor } from './processor.mjs';

// A Markdown parser written in Rust
const satteriPromise = supportsRustTooling()
  ? import(constants.SATTERI_PACKAGE)
  : Promise.resolve();

/**
 * Parses Markdown with satteri, or with micromark where satteri has no binary.
 *
 * @param {string} source
 * @param {import('unified').Processor} processor - The one with micromark
 * @param {Record<string, boolean>} features - What the processor parses
 * @returns {Promise<import('mdast').Root>}
 */
export const parseWith = async (source, processor, features) => {
  const satteri = await satteriPromise;

  return satteri
    ? satteri.markdownToMdast(source, { features })
    : processor.parse(source);
};

/**
 * Parses a Markdown document, not an MDX one. With remark plugins configured,
 * micromark parses it, as they may extend its syntax.
 *
 * @param {string} source
 * @returns {Promise<import('mdast').Root>}
 */
export const parseMarkdown = async source => {
  const { remarkPlugins } = getConfig('ast').markdown;
  const processor = getProcessor('ast');

  return remarkPlugins.length > 0
    ? processor.parse(source)
    : parseWith(source, processor, constants.GFM_FEATURES);
};
