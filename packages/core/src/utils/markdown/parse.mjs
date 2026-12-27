import { createRequire } from 'node:module';

import { visit } from 'unist-util-visit';

import { GFM_FEATURES, MATH_TYPES } from './constants.mjs';

// A Markdown parser written in Rust. It is required, as TypeScript would load
// its types on an import, and they clash with the MDX ones
export const { markdownToMdast } = createRequire(import.meta.url)('satteri');

/**
 * Gives a math node the data `remark-math` does, which plugins rendering it,
 * such as `rehype-katex`, read.
 *
 * @param {import('mdast').Nodes & { value: string }} node
 */
const addMathData = node => {
  const isInline = node.type === 'inlineMath';
  const text = { type: 'text', value: node.value };

  const properties = {
    className: ['language-math', isInline ? 'math-inline' : 'math-display'],
  };

  const code = {
    type: 'element',
    tagName: 'code',
    properties,
    children: [text],
  };

  node.data = isInline
    ? { hName: 'code', hProperties: properties, hChildren: [text] }
    : { hName: 'pre', hChildren: [code] };
};

/**
 * Puts back the `\\|` of the math of a table cell, which `remark-math` keeps. A
 * `|` in a cell can only have been written so.
 *
 * @param {import('mdast').TableCell} cell
 */
const keepEscapedPipes = cell => {
  visit(cell, 'inlineMath', node => {
    node.value = node.value.replaceAll('|', '\\|');
  });
};

/**
 * Remark plugin that parses Markdown documents with satteri, in place of
 * micromark. MDX is left to micromark, as is the syntax that satteri has no
 * feature for.
 *
 * @this {import('unified').Processor}
 * @param {object} [options]
 * @param {Record<string, unknown>} [options.features] - The features of satteri
 * to turn on, such as `math` and `directive`
 */
export default function remarkSatteri({ features } = {}) {
  if (this.data('mdx')) {
    return;
  }

  const options = { features: { ...GFM_FEATURES, ...features } };

  /** @type {import('unified').Parser} */
  this.parser = source => {
    // @ts-expect-error: satteri's types are not loaded
    const tree = markdownToMdast(source, options);

    if (features?.math) {
      visit(tree, 'tableCell', keepEscapedPipes);
      visit(tree, MATH_TYPES, addMathData);
    }

    return tree;
  };
}
