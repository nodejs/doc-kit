import { createHighlighter } from '@doc-kit/core/plugins/shiki/highlighter.mjs';
import { highlightType } from '@doc-kit/core/plugins/type-annotations/highlighter.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { memoize } from '@doc-kit/core/utils/misc.mjs';
import rehypeShiki from '@node-core/rehype-shiki/plugin';
import { toHast } from 'mdast-util-to-hast';
import { hastToHtml } from 'satteri';
import { u as createTree } from 'unist-builder';

import { JSX_IMPORTS } from '../../html/constants.mjs';
import { createJSXElement } from './ast.mjs';

// Loaded ahead of time, as trees are transformed synchronously
let highlighter;
let highlightCodeBlocks;

/**
 * Loads the highlighter. Call it before building pages.
 */
export const loadHighlighter = async () => {
  highlighter = await createHighlighter(getConfig('jsx-ast').shiki);
  highlightCodeBlocks = await rehypeShiki({ highlighter });
};

// The same few hundred types appear thousands of times
const renderType = memoize(
  (owner, node) => hastToHtml(highlightType(node, owner)),
  ({ value, data }) => JSON.stringify([value, data])
);

/**
 * Highlights a type, as the HTML of an inline `<code>`.
 *
 * @param {import('mdast').Node} node - The `typeAnnotation`
 * @returns {string}
 */
export const typeToHtml = node => renderType(highlighter, node);

/**
 * Turns highlighted code into a box.
 *
 * @param {import('hast').Element} pre
 * @returns {import('mdast').Node}
 */
const toCodeBox = ({
  properties: { class: className, ...properties },
  children: [code],
}) =>
  createJSXElement(JSX_IMPORTS.CodeBox.name, {
    inline: false,
    className,
    ...properties,
    children: [
      createJSXElement('code', {
        inline: false,
        dangerouslySetInnerHTML: { __html: hastToHtml(code.children) },
      }),
    ],
  });

/**
 * Creates a box of highlighted TypeScript.
 *
 * @param {string} code
 * @returns {import('mdast').Node}
 */
export const createCodeBox = code =>
  toCodeBox(highlighter.highlightToHast(code, 'typescript').children[0]);

/**
 * Creates a box for a code block, or tabs for several.
 *
 * @param {Array<import('mdast').Code>} blocks - Adjacent ones
 * @returns {import('mdast').Node}
 */
export const createCodeBlock = blocks => {
  const tree = toHast(
    createTree(
      'root',
      blocks.map(block => ({ ...block, lang: block.lang || 'text' }))
    )
  );

  highlightCodeBlocks(tree);

  const [{ tagName, properties, children }] = tree.children;

  if (tagName === 'pre') {
    return toCodeBox(tree.children[0]);
  }

  const { languages, displayNames, defaultTab } = properties;

  return createJSXElement(JSX_IMPORTS.CodeTabs.name, {
    inline: false,
    languages,
    displayNames,
    defaultTab,
    children: children.map(toCodeBox),
  });
};
