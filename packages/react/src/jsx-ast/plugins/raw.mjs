'use strict';

import rehypeRaw from 'rehype-raw';
import { EXIT, visit } from 'unist-util-visit';

import { AST_NODE_TYPES } from '../constants.mjs';

const codeMetaProperty = 'codeMeta';

/**
 * Stores fenced code metadata on properties before rehypeRaw reparses the tree.
 */
const preserveCodeMeta = tree => {
  visit(tree, 'element', node => {
    const meta = node.data?.meta;

    if (node.tagName === 'code' && typeof meta === 'string') {
      node.properties ||= {};
      node.properties[codeMetaProperty] = meta;
    }
  });
};

/**
 * Restores fenced code metadata so the Shiki plugin can read displayName.
 */
const restoreCodeMeta = tree => {
  visit(tree, 'element', node => {
    const meta = node.properties?.[codeMetaProperty];

    if (node.tagName === 'code' && typeof meta === 'string') {
      node.data = { ...node.data, meta };
      delete node.properties[codeMetaProperty];
    }
  });
};

/**
 * Whether a page has any HTML of its own.
 *
 * @param {import('hast').Root} tree
 * @returns {boolean}
 */
const hasRaw = tree => {
  let found = false;

  visit(tree, 'raw', () => {
    found = true;

    return EXIT;
  });

  return found;
};

/**
 * Converts any `raw` HTML in the Markdown to AST, in order for Recma to
 * understand it, keeping the metadata of fenced code. A page without any is
 * left as it is.
 */
export default function rawToAST() {
  // HTML and JSX nodes pass through, as we created them during the generation
  const parse = rehypeRaw({
    passThrough: ['element', ...Object.values(AST_NODE_TYPES.MDX)],
  });

  return (tree, file) => {
    if (!hasRaw(tree)) {
      return;
    }

    preserveCodeMeta(tree);

    const parsed = parse(tree, file);

    restoreCodeMeta(parsed);

    return parsed;
  };
}
