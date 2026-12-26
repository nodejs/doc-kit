import { visit } from 'unist-util-visit';

import * as constants from './constants.mjs';

/**
 * The canonical form of a type, from what is between its braces: on a single
 * line, unescaped, with spaced union separators.
 *
 * @param {string} type
 * @returns {string}
 */
export const normalizeType = type =>
  type
    .replace(constants.LINE_START, ' ')
    .replace(constants.WHITESPACE, ' ')
    .trim()
    .replace(constants.CHARACTER_ESCAPE, '$1')
    .replace(constants.UNION_SEPARATOR, ' | ');

/**
 * Whether a node is a bare or `<...>` URL, whose braces are part of it.
 *
 * @param {import('mdast').Nodes} node
 * @param {string} source
 * @returns {boolean}
 */
export const isURL = ({ type, position }, source) =>
  type === 'link' && source[position.start.offset] !== '[';

/**
 * Finds the offset after the `}` closing a type.
 *
 * @param {string} source
 * @param {number} start - The offset of its `{`
 * @returns {number} `Infinity` when nothing closes it
 */
export const findTypeEnd = (source, start) => {
  let depth = 0;

  const braces = source.slice(start).matchAll(constants.BRACES);

  for (const { 0: brace, index } of braces) {
    depth += brace === '{' ? 1 : -1;

    if (depth === 0) {
      return start + index + 1;
    }
  }

  return Infinity;
};

/**
 * Whether a text has the braces its source has: an entity can stand for one.
 *
 * @param {import('mdast').Text} text
 * @param {string} source
 * @returns {boolean}
 */
export const hasSourceBraces = ({ value, position }, source) => {
  const written = source.slice(position.start.offset, position.end.offset);

  const braces = value.split(constants.BRACES);
  const writtenBraces = written.split(constants.BRACES);

  return braces.length === writtenBraces.length;
};

/**
 * Finds the first type that opens in a text, and closes in it or in a text after
 * it. Nodes in between, such as the `<string>` of `{Array<string>}` read as HTML,
 * are part of the type.
 *
 * @param {Array<import('mdast').PhrasingContent>} nodes - The text, and the nodes after it
 * @param {string} source
 * @returns {{ start: number, end: number, last: number } | undefined} Its
 * offsets, braces included, and the index of the node it closes in
 */
export const findType = (nodes, source) => {
  const [{ position }] = nodes;
  const offset = position.start.offset;

  // With the character after the text, which the type may start with
  const written = source.slice(offset, position.end.offset + 1);
  const openings = written.matchAll(constants.TYPE_OPENING);

  for (const { index } of openings) {
    const start = offset + index;
    const end = findTypeEnd(source, start);
    const last = nodes.findIndex(node => node.position.end.offset >= end);

    if (nodes[last]?.type === 'text' && hasSourceBraces(nodes[last], source)) {
      return { start, end, last };
    }
  }

  return undefined;
};

/**
 * The value of a text before the `{` at an offset of its source.
 *
 * @param {import('mdast').Text} text
 * @param {string} source
 * @param {number} offset
 * @returns {string}
 */
export const getValueBefore = ({ value, position }, source, offset) => {
  const parts = source.slice(position.start.offset, offset).split('{');

  return value.split('{', parts.length).join('{');
};

/**
 * The value of a text after the `}` that ends at an offset of its source.
 *
 * @param {import('mdast').Text} text
 * @param {string} source
 * @param {number} offset
 * @returns {string}
 */
export const getValueAfter = ({ value, position }, source, offset) => {
  const parts = source.slice(position.start.offset, offset).split('}');

  return value
    .split('}')
    .slice(parts.length - 1)
    .join('}');
};

/**
 * @param {string} type
 * @param {string} value
 * @param {import('unist').Point} start
 * @param {import('unist').Point} end
 * @returns {import('mdast').Nodes}
 */
const createNode = (type, value, start, end) => ({
  type,
  value,
  position: { start, end },
});

/**
 * Splits the texts a type opens and closes in, often the same one, into the
 * text before it, the type, and the text after it.
 *
 * @param {import('mdast').Text} first
 * @param {import('mdast').Text} last
 * @param {{ start: number, end: number }} type
 * @param {string} source
 * @returns {Array<import('mdast').Nodes>}
 */
export const splitAtType = (first, last, { start, end }, source) => {
  const before = getValueBefore(first, source, start);
  const type = normalizeType(source.slice(start + 1, end - 1));
  const after = getValueAfter(last, source, end);

  const opening = first.position.start;
  const rest = { ...last.position.start, offset: end };
  const closing = last.position.end;

  const nodes = [
    createNode('text', before, opening, closing),
    createNode('typeAnnotation', type, opening, closing),
    createNode('text', after, rest, closing),
  ];

  return nodes.filter(({ value }) => value);
};

/**
 * Whether a text may have types.
 *
 * @param {import('mdast').Text} text
 * @param {import('mdast').Parents} parent
 * @param {string} source
 * @returns {boolean}
 */
const canHaveTypes = (text, parent, source) =>
  text.value.includes('{') &&
  hasSourceBraces(text, source) &&
  !isURL(parent, source);

/**
 * Replaces the first type of a text, and what else it spans, with a
 * `typeAnnotation` node.
 *
 * @param {import('mdast').Text} text
 * @param {number} index - Its index in the parent
 * @param {import('mdast').Parents} parent
 * @param {string} source
 * @returns {number} The index of the node to go on with
 */
export const annotateText = (text, index, parent, source) => {
  if (!canHaveTypes(text, parent, source)) {
    return index + 1;
  }

  const nodes = parent.children.slice(index);
  const type = findType(nodes, source);

  if (!type) {
    return index + 1;
  }

  const parts = splitAtType(text, nodes[type.last], type, source);

  parent.children.splice(index, type.last + 1, ...parts);

  // The text after the type may have more
  return index + parts.findIndex(node => node.type === 'typeAnnotation') + 1;
};

/**
 * Replaces every type of a tree with a `typeAnnotation` node.
 *
 * @param {import('mdast').Root} tree
 * @param {import('vfile').VFile} file - What the tree was parsed from
 */
export const annotateTypes = (tree, file) => {
  const source = String(file);

  visit(tree, 'text', (text, index, parent) =>
    annotateText(text, index, parent, source)
  );
};
