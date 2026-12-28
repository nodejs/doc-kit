import { typeToHast } from './hast.mjs';

/**
 * Renders a `typeAnnotation` as one highlighted `<code>`. Each resolved
 * identifier's exact character range is wrapped in an `<a>` via Shiki
 * decorations. Values that are not TypeScript (display names such as
 * `HTTP/2 Headers Object`) are highlighted as plain text, so their prose is
 * not coloured as operators and numeric literals.
 *
 * A type that failed to parse, or in which nothing resolved, is not
 * highlighted, as it isn't worth paying for.
 *
 * @param {import('mdast').Node} node
 * @param {import('#plugins/shiki/highlighter.mjs').SyntaxHighlighter} highlighter
 * @returns {import('hast').Element}
 */
export const highlightType = (node, highlighter) => {
  const links = node.data?.links ?? [];

  if (node.data?.parseError || links.length === 0) {
    return typeToHast(node);
  }

  const { shiki, resolveLanguage } = highlighter;
  const [lightTheme, darkTheme] = shiki.getLoadedThemes();

  const root = shiki.codeToHast(node.value, {
    lang: resolveLanguage(node.data?.typescript ? 'typescript' : 'text'),
    themes: { light: lightTheme, dark: darkTheme },
    decorations: links.map(({ start, end, href }) => ({
      start,
      end,
      tagName: 'a',
      properties: { href, class: 'type-link' },
      alwaysWrap: true,
    })),
  });

  // codeToHast wraps the highlighted line in <pre><code>; re-shape that into
  // a single inline <code> element ("only the outermost type opens/closes
  // the code fragment")
  const [preElement] = root.children;
  const [codeElement] = preElement.children;

  return {
    type: 'element',
    tagName: 'code',
    properties: { class: `${preElement.properties.class} type` },
    children: codeElement.children,
  };
};
