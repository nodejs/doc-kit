import { u as createTree } from 'unist-builder';
import { visit } from 'unist-util-visit';

import getConfig from '#utils/configuration/index.mjs';
import { stringify } from '#utils/markdown/stringify.mjs';

import { DISPLAY_NAME } from '../constants.mjs';

/**
 * Serialises block nodes back to Markdown.
 *
 * @param {Array<import('mdast').RootContent>} nodes
 * @param {boolean} [mdx] Whether the nodes come from an MDX document
 * @returns {string}
 */
export const blocksToMarkdown = (nodes, mdx = false) =>
  stringify(createTree('root', nodes), mdx, getConfig('json').parser?.features);

/**
 * Collects the fenced code blocks of a body
 *
 * @param {Array<import('mdast').RootContent>} nodes
 * @returns {Array<import('../types').Example>}
 */
export const extractExamples = nodes => {
  const examples = [];

  visit(createTree('root', nodes), 'code', node => {
    examples.push({
      language: node.lang ?? null,
      displayName: DISPLAY_NAME.exec(node.meta ?? '')?.[1] ?? null,
      code: node.value,
    });
  });

  return examples;
};
