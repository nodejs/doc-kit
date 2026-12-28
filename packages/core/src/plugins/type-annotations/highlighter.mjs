import { typeAnnotationToHast } from './hast.mjs';

/**
 * Creates the syntax-highlighted mdast→hast handler for `typeAnnotation`
 * nodes, used by the web (JSX) pipeline. The whole type is highlighted as one
 * inline fragment, and each resolved identifier's exact character range is
 * wrapped in an `<a>`. Values that are not TypeScript (display names such as
 * `HTTP/2 Headers Object`) are highlighted as plain text, so their prose is not
 * coloured as operators and numeric literals.
 *
 * Falls back to the minimal handler when the type failed to parse or nothing
 * resolved (no point paying for highlighting then).
 *
 * @param {() => import('#plugins/highlight/highlighter.mjs').SyntaxHighlighter} getHighlighter - Gives the highlighter, once a type is highlighted
 * @returns {(state: import('mdast-util-to-hast').State, node: import('mdast').Node) => import('hast').Element}
 */
export const createTypeAnnotationHandler = getHighlighter => (state, node) => {
  const links = node.data?.links ?? [];

  if (node.data?.parseError || links.length === 0) {
    return typeAnnotationToHast(state, node);
  }

  const preElement = getHighlighter().highlightToHast(
    node.value,
    node.data?.typescript ? 'typescript' : 'text',
    links
  );

  // Re-shape the highlighted block into a single inline <code> element ("only
  // the outermost type opens/closes the code fragment")
  const [codeElement] = preElement.children;

  const result = {
    type: 'element',
    tagName: 'code',
    properties: {
      className: [...preElement.properties.className, 'type'],
    },
    children: codeElement.children,
  };

  state.patch(node, result);

  return state.applyData(node, result);
};
