import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { importFromURL } from '@doc-kit/core/utils/loaders.mjs';
import { replaceTree } from '@doc-kit/core/utils/markdown/parse.mjs';
import { markdownToJs } from 'satteri';
import { u as createTree } from 'unist-builder';

import { AST_NODE_TYPES, OPTIMIZE_STATIC } from '../constants.mjs';
import { createAlert } from './alerts.mjs';
import transformElements from './elements.mjs';
import { createCodeBlock, typeToHtml } from './highlight.mjs';

/**
 * Whether a node is a code block, and not one a parser renders as something
 * else.
 *
 * @param {import('unist').Node} [node]
 */
const isCodeBlock = node => node?.type === 'code' && !node.data?.hName;

/**
 * State shared while converting a tree.
 *
 * @typedef {Object} Conversion
 * @property {boolean} [hasHTML] - Whether the document has HTML of its own
 */

/**
 * Converts nodes to ones satteri can compile, grouping adjacent code blocks.
 *
 * @param {Array<import('unist').Node>} nodes
 * @param {Conversion} conversion
 * @returns {Array<import('unist').Node>}
 */
const convertAll = (nodes, conversion) => {
  const converted = [];

  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];

    if (isCodeBlock(node)) {
      const blocks = [node];

      while (isCodeBlock(nodes[index + 1])) {
        blocks.push(nodes[++index]);
      }

      converted.push(createCodeBlock(blocks));
    } else if (node.type !== AST_NODE_TYPES.MDX.ESM) {
      // Pages use the components of the site, whatever they import
      converted.push(convert(node, conversion));
    }
  }

  return converted;
};

/**
 * Converts a node and its descendants.
 *
 * @param {import('unist').Node} node
 * @param {Conversion} conversion
 * @returns {import('unist').Node}
 */
const convert = (node, conversion) => {
  const { data, ...converted } =
    (node.type === 'blockquote' && createAlert(node)) || node;
  const { hName, hProperties, hChildren } = data ?? {};

  // Set by parsers and `createElement`, to render a node as an element
  if (hName) {
    return {
      type: 'element',
      data: { hName, hProperties },
      children: convertAll(
        hChildren ??
          node.children ??
          (node.value ? [{ type: 'text', value: node.value }] : []),
        conversion
      ),
    };
  }

  if (node.type === 'typeAnnotation') {
    return { type: 'html', value: typeToHtml(node) };
  }

  if (node.type === 'html') {
    conversion.hasHTML = true;
  }

  if (hProperties) {
    converted.data = { hProperties };
  }

  if (converted.children) {
    converted.children = convertAll(converted.children, conversion);
  }

  return converted;
};

/**
 * Compiles a page to the body of a function, which takes the JSX runtime and
 * returns the page's component as `default`.
 *
 * @param {import('mdast').Root} tree
 * @returns {Promise<string>}
 */
export const compilePage = async tree => {
  // A parser of its own has no options
  const { features, hastPlugins = [] } = getConfig('jsx-ast').parser ?? {};
  const plugins = await Promise.all(hastPlugins.map(url => importFromURL(url)));

  const conversion = {};
  const nodes = convertAll(tree.children, conversion);

  const { code } = await markdownToJs('', {
    features: {
      gfm: true,
      ...features,
      frontmatter: false,
      // Parses the page again, so only if there is any
      rawHtml: Boolean(conversion.hasHTML),
    },
    outputFormat: 'function-body',
    optimizeStatic: OPTIMIZE_STATIC,
    mdastPlugins: [replaceTree(createTree('root', nodes))],
    hastPlugins: [...plugins, transformElements],
  });

  return code;
};
