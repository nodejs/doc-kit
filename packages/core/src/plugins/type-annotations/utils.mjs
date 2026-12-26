import { u as createTree } from 'unist-builder';
import { visit } from 'unist-util-visit';

import * as scan from './scan.mjs';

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
 * @param {string} text
 * @returns {number} How many braces it has
 */
const countBraces = text => text.split('{').length + text.split('}').length;

/**
 * Whether a text has the braces its source has: an entity can stand for one.
 *
 * @param {import('mdast').Text} text
 * @param {string} source
 * @returns {boolean}
 */
export const hasSourceBraces = ({ value, position }, source) => {
  const written = source.slice(position.start.offset, position.end.offset);

  return countBraces(value) === countBraces(written);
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

  return scan
    .findOpenings(source, position)
    .map(start => ({ start, end: scan.findTypeEnd(source, start) }))
    .filter(braces => scan.isType(source, braces))
    .map(braces => ({
      ...braces,
      last: nodes.findIndex(node => node.position.end.offset >= braces.end),
    }))
    .find(
      ({ last }) =>
        nodes[last]?.type === 'text' && hasSourceBraces(nodes[last], source)
    );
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
  const type = scan.normalizeType(source.slice(start + 1, end - 1));
  const after = getValueAfter(last, source, end);

  const opening = first.position.start;
  const rest = { ...last.position.start, offset: end };
  const closing = last.position.end;

  const position = { start: opening, end: closing };

  const nodes = [
    createTree('text', { position }, before),
    createTree('typeAnnotation', { position }, type),
    createTree('text', { position: { start: rest, end: closing } }, after),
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
 * @param {{ toString(): string }} file - What the tree was parsed from
 */
export const annotateTypes = (tree, file) => {
  const source = String(file);

  visit(tree, 'text', (text, index, parent) =>
    annotateText(text, index, parent, source)
  );
};
