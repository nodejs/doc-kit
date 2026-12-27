import { hastToHtml, markdownToHast, markdownToMdast } from 'satteri';
import { u as createTree } from 'unist-builder';
import { remove } from 'unist-util-remove';
import { SKIP, visit } from 'unist-util-visit';

import { INLINE_FEATURES } from './markdown/constants.mjs';
import { replaceTree } from './markdown/parse.mjs';

/**
 * Parses a single line of markdown (a change description, a summary, ...) into
 * the inline nodes it is made of.
 *
 * @param {string} markdown - The markdown to parse.
 * @param {boolean} [dropLinks] - Replace links with their text? Anchors cannot
 * nest, so content rendered inside a link must not contain one.
 * @returns {Array<import('mdast').PhrasingContent>} The parsed nodes.
 */
export const parseInline = (markdown, dropLinks = false) => {
  const tree = markdownToMdast(markdown, { features: INLINE_FEATURES });

  if (dropLinks) {
    visit(tree, 'link', (node, index, parent) => {
      parent.children.splice(index, 1, ...node.children);

      return [SKIP, index];
    });
  }

  const [first] = tree.children;

  // A single line of prose parses into one paragraph, which is dropped so the
  // nodes can be rendered inline
  return tree.children.length === 1 && first.type === 'paragraph'
    ? first.children
    : tree.children;
};

/**
 * Renders inline nodes as an HTML string, for the places that hand rendered
 * markup to a component through a data channel rather than as an AST. Raw HTML
 * is dropped, since the result is inserted into the page as-is.
 *
 * @param {Array<import('mdast').PhrasingContent>} nodes - The nodes to render.
 * @returns {string} The rendered HTML.
 */
export const renderAsHTML = nodes => {
  // In a paragraph, as satteri adds newlines between the children of a root
  const tree = createTree('root', [createTree('paragraph', nodes)]);

  const { children } = markdownToHast('', {
    features: INLINE_FEATURES,
    mdastPlugins: [replaceTree(tree)],
  });

  const [paragraph] = children;

  remove(paragraph, 'raw');

  return hastToHtml(paragraph.children);
};
