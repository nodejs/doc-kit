import { u as createTree } from 'unist-builder';

import { AST_NODE_TYPES } from '../constants.mjs';

/**
 * @typedef {Object} JSXOptions
 * @property {boolean} [inline] - Whether the element is inline
 * @property {(string | Array<import('unist').Node>)} [children] - Child content or nodes
 */

/**
 * Creates a plain element.
 *
 * @param {string} tagName
 * @param {import('hast').Properties} properties
 * @param {string | Array<string | import('unist').Node>} children
 * @returns {import('unist').Node}
 */
export const createElement = (tagName, properties, children) =>
  createTree(
    'element',
    { data: { hName: tagName, hProperties: properties } },
    [children]
      .flat()
      .map(child =>
        typeof child === 'string' ? createTree('text', child) : child
      )
  );

/**
 * Creates an MDX JSX element.
 *
 * @param {string} name - The name of the JSX element
 * @param {JSXOptions & Record<string, any>} [options={}] - Options and/or attributes for the JSX node.
 * @returns {import('unist').Node} The created MDX JSX element node
 */
export const createJSXElement = (
  name,
  { inline = true, children = [], ...attributes } = {}
) => {
  // Convert string children to text node or use array directly
  const processedChildren =
    typeof children === 'string'
      ? [createTree('text', { value: children })]
      : children;

  const elementType = inline
    ? AST_NODE_TYPES.MDX.JSX_INLINE_ELEMENT
    : AST_NODE_TYPES.MDX.JSX_BLOCK_ELEMENT;

  const attrs = Object.entries(attributes)
    // Skip undefined/null values
    .filter(([, value]) => value != null)
    .map(([key, value]) => createAttributeNode(key, value));

  return createTree(elementType, {
    name,
    attributes: attrs,
    children: processedChildren,
  });
};

/**
 * Creates an MDX JSX attribute node based on the value type.
 *
 * @param {string} name - The attribute name
 * @param {any} value - The attribute value
 * @returns {import('unist').Node} The MDX JSX attribute node
 */
export const createAttributeNode = (name, value) => {
  // Use expression for objects and arrays
  if (value !== null && typeof value === 'object') {
    return createTree(AST_NODE_TYPES.MDX.JSX_ATTRIBUTE, {
      name,
      value: createTree(
        AST_NODE_TYPES.MDX.JSX_ATTRIBUTE_EXPRESSION,
        JSON.stringify(value)
      ),
    });
  }

  // For primitives, use simple string conversion.
  // If nullish, pass nothing.
  return createTree(AST_NODE_TYPES.MDX.JSX_ATTRIBUTE, {
    name,
    value: value == null ? value : String(value),
  });
};
