import { directiveToMarkdown } from 'mdast-util-directive';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { mdxToMarkdown } from 'mdast-util-mdx';
import { toMarkdown } from 'mdast-util-to-markdown';

import { typeAnnotationToMarkdown } from '#plugins/type-annotations/mdast.mjs';

/**
 * Creates a handler writing inline nodes between markers.
 *
 * @param {string} marker
 * @returns {import('mdast-util-to-markdown').Handle}
 */
const between = marker => (node, _, state, info) =>
  marker + state.containerPhrasing(node, info) + marker;

/**
 * The nodes of the syntax `parser.features` can turn on.
 *
 * @type {import('mdast-util-to-markdown').Options}
 */
const featuresToMarkdown = {
  handlers: {
    // Without its rules for text, which would escape colons
    ...directiveToMarkdown().handlers,
    /**
     * Writes a block of math.
     */
    math: ({ value }) => `$$\n${value}\n$$`,
    /**
     * Writes math in a text, whose pipes would end a table cell.
     */
    inlineMath: ({ value }, _, { stack }) => {
      const fence = value.includes('$') ? '$$' : '$';
      const math = stack.includes('tableCell')
        ? value.replaceAll('|', '\\|')
        : value;

      return fence + math + fence;
    },
    superscript: between('^'),
    subscript: between('~'),
    /**
     * Writes terms and their details.
     */
    descriptionList: (node, _, state, info) => state.containerFlow(node, info),
    descriptionTerm: between(''),
    /**
     * Writes the details of a term, after a colon.
     */
    descriptionDetails: (node, _, state, info) =>
      state.indentLines(state.containerFlow(node, info), (line, index) =>
        index === 0 ? `: ${line}` : line && `  ${line}`
      ),
  },
  join: [(_, { type }) => (type === 'descriptionDetails' ? 0 : undefined)],
};

const MARKDOWN = [
  typeAnnotationToMarkdown(),
  gfmToMarkdown(),
  featuresToMarkdown,
];
const MDX = [mdxToMarkdown(), gfmToMarkdown(), featuresToMarkdown];

/**
 * Writes a tree back as Markdown, which satteri can't do.
 *
 * @param {import('mdast').Nodes} tree
 * @param {boolean} [mdx] - Whether it comes from an MDX document
 * @returns {string}
 */
export const stringify = (tree, mdx = false) =>
  toMarkdown(tree, { extensions: mdx ? MDX : MARKDOWN }).trim();
