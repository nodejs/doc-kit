import { findAndReplace } from 'mdast-util-find-and-replace';
import { slice } from 'mdast-util-slice-markdown';
import { toString } from 'mdast-util-to-string';
import { visit } from 'unist-util-visit';

import { QUERIES } from './queries/constants.mjs';
import { isStabilityNode } from './queries/utils.mjs';

/**
 * Links the `Stability: N` prefix of every stability index in a tree
 *
 * @param {import('mdast').Root} tree
 * @param {string} url Where the stability index is documented
 */
export const linkStabilityPrefixes = (tree, url) =>
  visit(tree, isStabilityNode, node =>
    findAndReplace(node, [
      QUERIES.stabilityIndexPrefix,
      value => ({
        type: 'link',
        title: null,
        url,
        children: [{ type: 'text', value }],
      }),
    ])
  );

/**
 * The content of a stability blockquote without its `Stability: N - `
 * prefix, as a copy of the blockquote. The prefix may have been turned into a
 * link by the AST stage; the separator goes with it.
 *
 * @param {import('../generators/metadata/types').StabilityNode} node
 * @returns {import('mdast').Blockquote | null} The copy, or `null` when nothing follows the prefix
 */
export const removeStabilityPrefix = node => {
  const text = toString(node.children[0]);
  const match = QUERIES.stabilityIndex.exec(text);
  const start = match ? text.length - match[2].length : 0;

  return slice(node, start, undefined, {
    textHandling: { boundaries: 'preserve' },
  }).node;
};
