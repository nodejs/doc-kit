import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { importList } from '@doc-kit/core/utils/loaders.mjs';
import { replaceTree } from '@doc-kit/core/utils/markdown/parse.mjs';
import { markdownToJs } from 'satteri';
import { u as createTree } from 'unist-builder';

import { JSX_IMPORTS } from '../../html/constants.mjs';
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
 * Whether a node is a configured component with children, which it may go
 * through.
 *
 * @param {import('unist').Node} node
 */
const isConfiguredParent = ({ type, name, children }) =>
  (type === AST_NODE_TYPES.MDX.JSX_BLOCK_ELEMENT ||
    type === AST_NODE_TYPES.MDX.JSX_INLINE_ELEMENT) &&
  /^[A-Z]|\./.test(name) &&
  !Object.hasOwn(JSX_IMPORTS, name) &&
  children.length > 0;

/**
 * State shared while converting a tree.
 *
 * @typedef {Object} Conversion
 * @property {boolean} hasHTML - Whether the document has HTML of its own
 * @property {boolean} hasConfiguredParent - Whether a configured component has children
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

  // Parsers set `data` to render a node as an element
  const {
    hName = node.tagName,
    hProperties = node.properties,
    hChildren,
  } = data ?? {};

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

  if (isConfiguredParent(node)) {
    conversion.hasConfiguredParent = true;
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
 * Gives the footnotes of a page ids of their own, as composed pages have those
 * of several.
 *
 * @param {boolean | import('satteri').Features['gfm']} gfm - The configured `features.gfm`
 * @param {string} api
 * @returns {import('satteri').Features['gfm']}
 */
const prefixFootnotes = (gfm, api) =>
  gfm && {
    ...gfm,
    footnotes: gfm.footnotes !== false && {
      clobberPrefix: `user-content-${api}-`,
      ...gfm.footnotes,
    },
  };

/**
 * Compiles a page to the body of a function, which takes the JSX runtime and
 * returns the page's component as `default`.
 *
 * @param {import('mdast').Root} tree
 * @param {string} api - The page's
 * @returns {Promise<string>}
 */
export const compilePage = async (tree, api) => {
  // A parser of its own has no options
  const { features, hastPlugins } = getConfig('jsx-ast').parser ?? {};
  const plugins = await importList(hastPlugins);

  const conversion = { hasHTML: false, hasConfiguredParent: false };
  const nodes = convertAll(tree.children, conversion);

  // Going through merged children, components would find only one
  const optimize = !conversion.hasConfiguredParent;

  const { code } = await markdownToJs('', {
    features: {
      ...features,
      gfm: prefixFootnotes(features?.gfm ?? true, api),
      frontmatter: false,
      // Parses the page again, so only if there is any. The HTML of types is
      // used as it is, unless the page isn't optimized
      rawHtml: conversion.hasHTML || !optimize,
    },
    outputFormat: 'function-body',
    optimizeStatic: optimize ? OPTIMIZE_STATIC : undefined,
    mdastPlugins: [replaceTree(createTree('root', nodes))],
    hastPlugins: [...plugins, transformElements],
  });

  return code;
};
