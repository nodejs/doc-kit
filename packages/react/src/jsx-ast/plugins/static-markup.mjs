import { LANGUAGE_PREFIX } from '@doc-kit/core/plugins/highlight/constants.mjs';
import { createTypeAnnotationHandler } from '@doc-kit/core/plugins/type-annotations/highlighter.mjs';
import { memoize } from '@doc-kit/core/utils/misc.mjs';
import { toHtml } from 'hast-util-to-html';
import { SKIP, visit } from 'unist-util-visit';

import { createJSXElement } from '../utils/ast.mjs';
import { getLanguageDisplayName } from '../utils/language.mjs';

// Highlighted code is static: an island adopts it without rendering it again.
// So it reaches the page as the markup it renders to, rather than each of its
// tokens becoming a hast element, then a JSX element, then generated code,
// only to be rendered back into that same markup.

/**
 * Whether an element is highlighted code: the `<pre>` of a block, or the
 * `<code>` of a type.
 *
 * @param {import('hast').Element} element
 */
const isHighlighted = element =>
  element.properties.className?.includes('highlights') ?? false;

/**
 * The attributes and the markup of the `<code>` of highlighted code.
 *
 * @param {import('hast').Element} code - The `<code>`
 * @returns {{ attributes: Record<string, unknown>, html: string }}
 */
const toMarkup = code => ({
  attributes: {
    ...code.properties,
    className: code.properties.className?.join(' '),
  },
  html: toHtml(code.children),
});

/**
 * A JSX `<code>` holding highlighted markup as it is.
 *
 * @param {ReturnType<typeof toMarkup>} markup
 * @param {boolean} [inline] - Whether it's a type's, rather than a block's
 */
const createCodeElement = ({ attributes, html }, inline = false) =>
  createJSXElement('code', {
    inline,
    ...attributes,
    dangerouslySetInnerHTML: { __html: html },
  });

/**
 * Embeds the highlighted code blocks of a tree, and labels them with their
 * language.
 *
 * @template {import('hast').Root} T
 * @param {T} tree
 * @returns {T}
 */
export const embedHighlightedBlocks = tree => {
  visit(tree, 'element', node => {
    const [code] = node.children;

    if (node.tagName === 'pre' && code?.tagName === 'code') {
      if (isHighlighted(node)) {
        node.children[0] = createCodeElement(toMarkup(code));

        const language = node.properties.className
          .find(name => name.startsWith(LANGUAGE_PREFIX))
          ?.slice(LANGUAGE_PREFIX.length);

        // The code box shows it
        if (language) {
          node.properties.language ??= getLanguageDisplayName(language);
        }
      }

      return SKIP;
    }
  });

  return tree;
};

/**
 * Creates the `typeAnnotation` handler of `remark-rehype` highlighting types
 * and embedding them.
 *
 * Every highlighted type is kept, by highlighter: the same few hundred types
 * are highlighted thousands of times, `{string}` alone on most pages.
 *
 * @param {() => import('@doc-kit/core/plugins/highlight/highlighter.mjs').SyntaxHighlighter} getHighlighter - Gives the highlighter, once a type is highlighted
 * @returns {(state: import('mdast-util-to-hast').State, node: import('mdast').Node) => import('hast').ElementContent}
 */
export const embedHighlightedTypes = getHighlighter => {
  const highlight = createTypeAnnotationHandler(getHighlighter);

  const getMarkup = memoize(
    (_, state, node) => {
      const result = highlight(state, node);

      // A type that didn't parse, or links nowhere, isn't highlighted
      return isHighlighted(result) ? toMarkup(result) : undefined;
    },
    (_, node) => JSON.stringify([node.value, node.data])
  );

  return (state, node) => {
    const markup = getMarkup(getHighlighter(), state, node);

    if (markup === undefined) {
      return highlight(state, node);
    }

    const code = createCodeElement(markup, true);

    state.patch(node, code);

    return code;
  };
};

/**
 * Embeds the highlighted code blocks.
 *
 * @type {import('unified').Plugin<[], import('hast').Root>}
 */
export default () => embedHighlightedBlocks;
