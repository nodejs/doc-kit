import { defListToMarkdown } from 'mdast-util-definition-list';
import { directiveToMarkdown } from 'mdast-util-directive';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { mathToMarkdown } from 'mdast-util-math';
import { mdxToMarkdown } from 'mdast-util-mdx';
import { toMarkdown } from 'mdast-util-to-markdown';

/**
 * Creates a handler writing inline nodes between markers.
 *
 * @param {string} marker
 * @returns {import('mdast-util-to-markdown').Handle}
 */
const between = marker => (node, _, state, info) =>
  marker + state.containerPhrasing(node, info) + marker;

/**
 * Escapes the pipes of a value written as it is, which would end a table cell.
 *
 * @param {string} value
 * @param {import('mdast-util-to-markdown').State} state
 * @returns {string}
 */
const escapePipes = (value, { stack }) =>
  stack.includes('tableCell') ? value.replaceAll('|', '\\|') : value;

const directive = directiveToMarkdown();
const { handlers: definitionList } = defListToMarkdown;

/**
 * The nodes of types, and of the syntax `parser.features` can turn on, but math.
 *
 * @type {import('mdast-util-to-markdown').Options}
 */
const docKitToMarkdown = {
  handlers: {
    ...directive.handlers,
    /**
     * Writes a type.
     */
    typeAnnotation: ({ value }, _, state) => `{${escapePipes(value, state)}}`,
    superscript: between('^'),
    subscript: between('~'),
    // satteri names these otherwise
    descriptionList: definitionList.defList,
    descriptionTerm: definitionList.defListTerm,
    descriptionDetails: definitionList.defListDescription,
  },
  join: [(_, { type }) => (type === 'descriptionDetails' ? 0 : undefined)],
};

/**
 * What to escape in text for each feature that is on, as it's plain text when
 * it's off. GFM already escapes the tildes of `subscript`.
 *
 * @type {Record<string, import('mdast-util-to-markdown').Options['unsafe']>}
 */
const FEATURES_UNSAFE = {
  directive: directive.unsafe,
  superscript: [{ character: '^', inConstruct: 'phrasing' }],
  definitionList: defListToMarkdown.unsafe,
};

const MARKDOWN = [gfmToMarkdown(), docKitToMarkdown];
const MDX = [mdxToMarkdown(), ...MARKDOWN];

/**
 * Writes a tree back as Markdown, which satteri can't do.
 *
 * @param {import('mdast').Nodes} tree
 * @param {boolean} [mdx] - Whether it comes from an MDX document
 * @param {Record<string, unknown>} [features] - The `parser.features` it was parsed with
 * @returns {string}
 */
export const stringify = (tree, mdx = false, features = {}) => {
  const math = mathToMarkdown(features.math);
  const featuresUnsafe = { ...FEATURES_UNSAFE, math: math.unsafe };

  return toMarkdown(tree, {
    extensions: mdx ? MDX : MARKDOWN,
    handlers: {
      ...math.handlers,
      /**
       * Writes math in a text, which may be in a table.
       */
      inlineMath: (node, parent, state, info) =>
        escapePipes(math.handlers.inlineMath(node, parent, state, info), state),
    },
    unsafe: Object.entries(featuresUnsafe).flatMap(([feature, unsafe]) =>
      features[feature] ? unsafe : []
    ),
  }).trim();
};
