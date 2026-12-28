import { isStronglyTypedList } from '@doc-kit/core/utils/queries/utils.mjs';
import {
  extractListItem,
  parseListItem,
} from '@doc-kit/core/utils/signature/listItem.mjs';
import parseSignature from '@doc-kit/core/utils/signature/parseSignature.mjs';
import { h as createElement } from 'hastscript';

import { JSX_IMPORTS } from '../../html/constants.mjs';
import { createJSXElement } from './ast.mjs';
import { getFullName } from './hast.mjs';
import { createCodeBox } from './highlight.mjs';

/**
 * Generates a string representation of a function or class signature.
 *
 * @param {string} functionName - The name of the function or class.
 * @param {import('@doc-kit/core/utils/signature/types').MethodSignature} signature - The parsed signature object.
 * @param {import('@doc-kit/core/generators/metadata/types').HeadingData} [heading] - Metadata of the heading being documented.
 */
export const generateSignature = (
  functionName,
  { params, return: returnType, extends: extendsType },
  heading
) => {
  // Class with `extends` clause
  if (extendsType) {
    return `class ${functionName} extends ${extendsType.type}`;
  }

  const isConstructor = heading?.type === 'ctor';

  // A constructor always yields an instance of its own class, so `void` is
  // never a correct fallback for one. Node's docs omit the `Returns:` line on
  // constructors by convention, so infer it from the class name instead.
  const result = returnType?.type ?? (isConstructor ? functionName : 'void');

  const parameters = params.map(({ name, optional, default: value }) =>
    optional || value ? `${name}?` : name
  );

  return `${isConstructor ? 'new ' : ''}${functionName}(${parameters.join(', ')}): ${result}`;
};

/**
 * Transforms a heading + list structure into a function/class signature block.
 * Mutates the `children` array by injecting the signature HAST node.
 *
 * @param {import('@types/mdast').Parent} parent - The parent MDAST node (usually a section).
 * @param {import('@doc-kit/core/generators/metadata/types').HeadingNode} heading - The heading node with metadata.
 * @param {number} idx - The index at which the heading occurs in `parent.children`.
 */
export const insertSignatureCodeBlock = ({ children }, { data }, idx) => {
  // Try to locate the parameter list immediately following the heading
  const listIdx = children.findIndex(isStronglyTypedList);

  const items = children[listIdx]?.children ?? [];
  const params = items.map(parseListItem);

  // Create a parsed signature object from the heading text and list
  const signature = parseSignature(data.text, params);

  // `parseSignature` marks the `params` in brackets in the heading as optional;
  // `createSignatureItem` reads it from the list items
  for (const [index, { optional }] of params.entries()) {
    if (optional) {
      items[index].data = { ...items[index].data, optional };
    }
  }

  if (data.type === 'class') {
    if (!signature.extends?.type) {
      // We don't need to add a signature block, since this class has nothing to
      // extend, or extends a link (``Extends: [`Base`][]``), which its list shows.
      return;
    }

    // The signature shows what the `Extends` list does
    children.splice(listIdx, 1);
  }

  // Determine the displayed name (e.g., handles cases like `new Foo`)
  const code = generateSignature(getFullName(data), signature, data);

  // Insert the highlighted signature block above the list
  children.splice(
    idx,
    0,
    createElement('div', { className: ['signature'] }, [createCodeBox(code)])
  );
};

/**
 * Creates an element whose content is for a prop of `Signature`.
 *
 * @param {'type' | 'description'} slot
 * @param {Array<import('mdast').Node>} children
 */
const createSlot = (slot, children) =>
  createJSXElement('span', { slot, children });

/**
 * Creates the item of a parameter, property or return value.
 *
 * @param {import('mdast').ListItem} item
 */
const createSignatureItem = item => {
  const {
    name,
    prefix,
    annotation,
    text,
    default: defaultValue,
    items,
    blocks,
  } = extractListItem(item);

  const description = [...text, ...blocks];

  return createJSXElement(JSX_IMPORTS.SignatureItem.name, {
    inline: false,
    name: prefix ?? name,
    kind: prefix === 'Returns' ? 'return' : undefined,
    // Left out rather than `false`, as attributes are strings
    optional:
      defaultValue !== undefined || item.data?.optional ? true : undefined,
    children: [
      ...(annotation ? [createSlot('type', [annotation])] : []),
      ...(description.length > 0
        ? [createSlot('description', description)]
        : []),
      ...items.map(createSignatureItem),
    ],
  });
};

/**
 * Creates a table of parameters or properties.
 *
 * @param {Array<import('mdast').ListItem>} items - Typed ones
 */
export const createSignatureTable = items => {
  const isPrefixed = items.length === 1 && extractListItem(items[0]).prefix;

  return createJSXElement(JSX_IMPORTS.Signature.name, {
    inline: false,
    title: isPrefixed ? undefined : 'Attributes',
    children: items.map(createSignatureItem),
  });
};
