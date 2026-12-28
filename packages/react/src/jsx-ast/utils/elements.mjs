import { u as createTree } from 'unist-builder';

import { createCodeBlock } from './highlight.mjs';

/**
 * Finds the children of an element by tag.
 *
 * @param {import('hast').Element | undefined} node
 * @param {...string} tagNames
 */
const childrenOf = (node, ...tagNames) =>
  node?.children.filter(({ tagName }) => tagNames.includes(tagName)) ?? [];

/**
 * A satteri plugin that drops comments, highlights code written in HTML, and
 * makes tables responsive.
 */
export default {
  name: 'transform-elements',
  /**
   * Drops comments.
   */
  comment: (node, context) => context.removeNode(node),
  element: [
    {
      filter: ['pre'],
      /**
       * Highlights code that has a language.
       */
      visit(node, context) {
        const { className = [] } =
          childrenOf(node, 'code')[0]?.properties ?? {};
        const lang = className.join(' ').match(/language-(\S+)/)?.[1];

        if (lang) {
          // The line break before `</code>` isn't a line of its own
          const value = context.textContent(node).replace(/\n$/, '');

          context.replaceNode(
            node,
            createCodeBlock([createTree('code', { lang }, value)])
          );
        }
      },
    },
    {
      filter: ['table'],
      /**
       * Labels the cells of a table with their column, and wraps it.
       */
      visit(node, context) {
        const [head] = childrenOf(node, 'thead');
        const [body] = childrenOf(node, 'tbody');
        const [headerRow] = childrenOf(head, 'tr');

        const headers = childrenOf(headerRow, 'th', 'td').map(cell =>
          context.textContent(cell)
        );

        for (const row of childrenOf(body, 'tr')) {
          for (const [column, cell] of childrenOf(row, 'th', 'td').entries()) {
            if (cell.tagName === 'td' && headers[column] !== undefined) {
              context.setProperty(cell, 'data-label', headers[column]);
            }
          }
        }

        context.wrapNode(node, {
          type: 'element',
          tagName: 'div',
          properties: { className: ['overflow-container'] },
          children: [],
        });
      },
    },
  ],
};
