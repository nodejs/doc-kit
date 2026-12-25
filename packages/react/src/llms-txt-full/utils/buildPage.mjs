import { getProcessor } from '@doc-kit/core/utils/markdown/processor.mjs';

/**
 * The Markdown of a page, from the content of its entries, in order.
 *
 * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} entries
 * @returns {string}
 */
export const buildPage = entries => {
  const processor = getProcessor('llms-txt-full', { mdx: entries[0].mdx });

  const markdown = entries
    .map(({ content }) => processor.stringify(content).trim())
    .filter(Boolean)
    .join('\n\n');

  return `${markdown}\n`;
};
