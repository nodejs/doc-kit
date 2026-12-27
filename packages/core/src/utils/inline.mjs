import { toHast } from 'mdast-util-to-hast';
import { hastToHtml, markdownToMdast } from 'satteri';
import { u as createTree } from 'unist-builder';

// Replaces links with their text
const DROP_LINKS = {
  name: 'drop-links',
  /**
   * Replaces a link.
   */
  link: ({ children }) => [...children],
};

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
  const tree = markdownToMdast(markdown, {
    features: { gfm: false, frontmatter: false },
    mdastPlugins: dropLinks ? [DROP_LINKS] : [],
  });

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
export const renderAsHTML = nodes =>
  hastToHtml(toHast(createTree('paragraph', nodes)).children);
