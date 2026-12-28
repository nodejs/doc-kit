import rehypeRaw from 'rehype-raw';
import { EXIT, visit } from 'unist-util-visit';

import { AST_NODE_TYPES } from '../constants.mjs';

const CODE_META_PROPERTY = 'codeMeta';

/**
 * Stores fenced code metadata on properties before rehypeRaw reparses the tree.
 */
const preserveCodeMeta = () => tree => {
  visit(tree, 'element', node => {
    const meta = node.data?.meta;

    if (node.tagName === 'code' && typeof meta === 'string') {
      node.properties ||= {};
      node.properties[CODE_META_PROPERTY] = meta;
    }
  });
};

/**
 * Restores fenced code metadata so the Shiki plugin can read displayName, and
 * gives code without a language the language `text`: the plugin leaves it out of
 * the tabs it makes of adjacent code blocks.
 */
const restoreCodeMeta = () => tree => {
  visit(tree, 'element', (node, _, parent) => {
    const meta = node.properties?.[CODE_META_PROPERTY];

    if (node.tagName === 'code' && typeof meta === 'string') {
      node.data = { ...node.data, meta };
      delete node.properties[CODE_META_PROPERTY];
    }

    if (node.tagName === 'code' && parent?.tagName === 'pre') {
      node.properties.className ??= ['language-text'];
    }
  });
};

/**
 * `rehype-raw`, for the pages with HTML only: it parses the whole page again.
 *
 * @param {import('rehype-raw').Options} options
 */
const parseRaw = options => {
  const parse = rehypeRaw(options);

  return (tree, file) => {
    let hasRaw = false;

    visit(tree, 'raw', () => {
      hasRaw = true;

      return EXIT;
    });

    return hasRaw ? parse(tree, file) : tree;
  };
};

/**
 * Converts any `raw` HTML in the Markdown to AST, in order for Recma to
 * understand it, keeping the metadata of fenced code.
 *
 * @type {import('unified').PluggableList}
 */
export default [
  preserveCodeMeta,
  // HTML and JSX nodes pass through, as we created them during the generation
  [
    parseRaw,
    { passThrough: ['element', ...Object.values(AST_NODE_TYPES.MDX)] },
  ],
  restoreCodeMeta,
];
