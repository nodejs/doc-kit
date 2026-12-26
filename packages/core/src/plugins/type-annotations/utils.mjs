import { visit } from 'unist-util-visit';

import * as constants from './constants.mjs';

/**
 * Removes the block quote markers and indentation a line starts with.
 *
 * @param {string} line
 * @returns {string}
 */
const trimLineStart = line => {
  let offset = 0;

  while (
    line[offset] === '>' ||
    line[offset] === ' ' ||
    line[offset] === '\t'
  ) {
    offset++;
  }

  return line.slice(offset);
};

/**
 * The canonical form of a type, from what is between its braces: on a single
 * line, unescaped, with spaced union separators.
 *
 * @param {string} type
 * @returns {string}
 */
export const normalizeType = type => {
  const [first, ...lines] = type.split('\n');

  return [first, ...lines.map(trimLineStart)]
    .join(' ')
    .replace(constants.WHITESPACE, ' ')
    .trim()
    .replace(constants.CHARACTER_ESCAPE, '$1')
    .replace(constants.UNION_SEPARATOR, ' | ');
};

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

  for (let offset = start; offset < source.length; offset++) {
    if (source[offset] === '{') {
      depth++;
    } else if (source[offset] === '}') {
      depth--;
    }

    if (depth === 0) {
      return offset + 1;
    }
  }

  return Infinity;
};

/**
 * Whether a type can start with a character: that of an identifier or number,
 * or some punctuation. Prose between two braces (`U+007B ({), and U+007D (}).`)
 * starts with punctuation no type can.
 *
 * @param {string} [character]
 * @returns {boolean}
 */
const isTypeStart = (character = '') =>
  (character >= 'a' && character <= 'z') ||
  (character >= 'A' && character <= 'Z') ||
  (character >= '0' && character <= '9') ||
  character >= '\u0080' ||
  constants.TYPE_START_PUNCTUATION.has(character);

/**
 * Whether a character is escaped: after an odd number of backslashes.
 *
 * @param {string} source
 * @param {number} offset - That of the character
 * @returns {boolean}
 */
const isEscaped = (source, offset) => {
  let start = offset;

  while (source[start - 1] === '\\') {
    start--;
  }

  return (offset - start) % 2 === 1;
};

/**
 * Finds the first character after an offset that isn't blank, nor the marker of
 * a block quote starting a line.
 *
 * @param {string} source
 * @param {number} start
 * @returns {string | undefined}
 */
const findContent = (source, start) => {
  let onNextLine = false;

  for (let offset = start + 1; offset < source.length; offset++) {
    const character = source[offset];

    onNextLine ||= character === '\n';

    if (character.trim() && !(onNextLine && character === '>')) {
      return character;
    }
  }

  return undefined;
};

/**
 * Whether the `{` at an offset opens a type: not escaped, nor of a template
 * literal's `${`, and followed by what a type can start with, on its line or
 * the next ones.
 *
 * @param {string} source
 * @param {number} start
 * @returns {boolean}
 */
export const isTypeOpening = (source, start) =>
  !isEscaped(source, start) &&
  source[start - 1] !== '$' &&
  isTypeStart(findContent(source, start));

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
  const { offset } = position.start;

  for (
    let start = source.indexOf('{', offset);
    start !== -1 && start < position.end.offset;
    start = source.indexOf('{', start + 1)
  ) {
    if (!isTypeOpening(source, start)) {
      continue;
    }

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
 * @param {{ toString(): string }} file - What the tree was parsed from
 */
export const annotateTypes = (tree, file) => {
  const source = String(file);

  visit(tree, 'text', (text, index, parent) =>
    annotateText(text, index, parent, source)
  );
};
