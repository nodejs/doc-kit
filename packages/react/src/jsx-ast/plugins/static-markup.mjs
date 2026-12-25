'use strict';

import { createTypeAnnotationHandler } from '@doc-kit/core/plugins/type-annotations/highlighter.mjs';
import { memoize } from '@doc-kit/core/utils/misc.mjs';
import { toHtml } from 'hast-util-to-html';
import { SKIP, visit } from 'unist-util-visit';

import { createJSXElement } from '../utils/ast.mjs';
import { getClassNames } from '../utils/hast.mjs';

// Highlighted code is static: an island adopts it without rendering it again.
// So it reaches the page as the markup it renders to, rather than each of its
// tokens becoming a hast element, then a JSX element, then generated code,
// only to be rendered back into that same markup.

/**
 * Whether an element is code Shiki highlighted: the `<pre>` of a block, or
 * the `<code>` of a type.
 *
 * @param {import('hast').Element} element
 */
const isHighlighted = element => getClassNames(element).includes('shiki');

/**
 * The attributes and the markup of the `<code>` of highlighted code.
 *
 * @param {import('hast').Element} code - The `<code>`
 * @returns {{ attributes: Record<string, unknown>, html: string }}
 */
const toMarkup = code => {
  const classNames = getClassNames(code);

  // JSX takes the class names as one `className`, which comes first, as
  // `class` did
  const attributes = {
    className: classNames.length > 0 ? classNames.join(' ') : undefined,
    ...code.properties,
  };

  delete attributes.class;

  return { attributes, html: toHtml(code.children) };
};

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
 * Embeds the code blocks of a tree that Shiki highlighted.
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
 * @param {() => import('@doc-kit/core/plugins/shiki/highlighter.mjs').SyntaxHighlighter} getHighlighter - Gives the highlighter, once a type is highlighted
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
 * Embeds the code blocks that Shiki highlighted.
 *
 * @type {import('unified').Plugin<[], import('hast').Root>}
 */
export default () => embedHighlightedBlocks;
