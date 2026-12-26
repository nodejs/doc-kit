import { SKIP, visit } from 'unist-util-visit';

import { INLINE_CONTAINERS, TYPE_START_PUNCTUATION } from './constants.mjs';

/**
 * Removes the indentation and block quote markers a line starts with.
 *
 * @param {string} line
 * @returns {string}
 */
export const trimLineStart = line => {
  let text = line.trimStart();

  while (text.startsWith('>')) {
    text = text.slice(1).trimStart();
  }

  return text;
};

/**
 * Finds the offset after the `}` closing a type.
 *
 * @param {string} source
 * @param {number} start - The offset of its `{`
 * @param {number} limit - The offset to stop at
 * @returns {number | undefined} Nothing when it is not closed
 */
const findTypeEnd = (source, start, limit) => {
  let depth = 0;

  for (let offset = start; offset < limit; offset++) {
    if (source[offset] === '{') {
      depth++;
    } else if (source[offset] === '}') {
      depth--;
    }

    if (depth === 0) {
      return offset + 1;
    }
  }

  return undefined;
};

/**
 * Whether what is between two braces is a type, from its first character: that
 * of an identifier or number, or some punctuation. Prose between two braces
 * (`U+007B ({), and U+007D (}).`) starts with punctuation no type can.
 *
 * @param {string} content
 * @returns {boolean}
 */
const isType = content => {
  const [first, ...lines] = content.split('\n');
  const [start = ''] = [first, ...lines.map(trimLineStart)]
    .join('')
    .trimStart();

  return (
    (start >= 'a' && start <= 'z') ||
    (start >= 'A' && start <= 'Z') ||
    (start >= '0' && start <= '9') ||
    start >= '\u0080' ||
    TYPE_START_PUNCTUATION.has(start)
  );
};

/**
 * Whether a node is a bare URL: other links start with a `[`.
 *
 * @param {import('mdast').Nodes} node
 * @param {string} source
 * @returns {boolean}
 */
export const isBareURL = ({ type, position }, source) =>
  type === 'link' && source[position?.start.offset] !== '[';

/**
 * Whether the braces of a node are part of it, rather than types: it has no
 * text, as code, or its text is a URL or the name of a definition.
 *
 * @param {import('mdast').Nodes} node
 * @param {string} source
 * @returns {boolean}
 */
const isSyntax = (node, source) =>
  !node.children?.length ||
  isBareURL(node, source) ||
  (node.type === 'linkReference' && node.referenceType !== 'full');

/**
 * Finds what isn't text within a node, such as code, HTML, and what other
 * plugins add.
 *
 * @param {import('mdast').Parents} parent
 * @param {string} source
 * @returns {Generator<[start: number, end: number]>} Offsets
 */
const findSyntax = function* ({ children }, source) {
  for (const child of children) {
    // Plugins that split texts leave them without a position
    if (child.type === 'text' || !child.position) {
      continue;
    }

    const { start, end } = child.position;

    if (isSyntax(child, source)) {
      yield [start.offset, end.offset];
      continue;
    }

    yield* findSyntax(child, source);

    // What follows its text, such as the URL of a link
    const textEnd = child.children.at(-1).position?.end.offset;

    if (textEnd < end.offset) {
      yield [textEnd, end.offset];
    }
  }
};

/**
 * Creates a function giving the point of an offset, for offsets asked in order.
 *
 * @param {string} source
 * @returns {(offset: number) => import('unist').Point}
 */
const createPointer = source => {
  let line = 1;
  let lineStart = 0;

  return offset => {
    let next = source.indexOf('\n', lineStart);

    while (next !== -1 && next < offset) {
      line++;
      lineStart = next + 1;
      next = source.indexOf('\n', lineStart);
    }

    return { line, column: offset - lineStart + 1, offset };
  };
};

/**
 * Finds the types of a node: balanced braces in its text that are neither
 * escaped, nor a template literal's `${`.
 *
 * @param {import('mdast').Parents} node
 * @param {string} source
 * @returns {Generator<[start: number, end: number]>} Offsets, braces included
 */
const findTypesWithin = function* (node, source) {
  const syntax = new Map(findSyntax(node, source));
  const { start, end: limit } = node.position;

  for (let index = start.offset; index < limit.offset; index++) {
    if (syntax.has(index)) {
      // The loop moves on to the character after it
      index = syntax.get(index) - 1;
    } else if (source[index] === '\\' && '\\{'.includes(source[index + 1])) {
      // An escaped brace, or a backslash that then doesn't escape one
      index++;
    } else if (source[index] === '{' && source[index - 1] !== '$') {
      const end = findTypeEnd(source, index, limit.offset);

      if (end && isType(source.slice(index + 1, end - 1))) {
        yield [index, end];

        // What is within a type, braces or syntax, is part of it
        index = end - 1;
      }
    }
  }
};

/**
 * Finds the types of a document.
 *
 * @param {string} source
 * @param {import('mdast').Root} tree - What the source parses into, types aside
 * @returns {Array<import('unist').Position>} Where each is, braces included
 */
export const findTypes = (source, tree) => {
  const toPoint = createPointer(source);
  const types = [];

  let brace = source.indexOf('{');

  visit(tree, INLINE_CONTAINERS, node => {
    const { start, end } = node.position;

    if (brace !== -1 && brace < start.offset) {
      brace = source.indexOf('{', start.offset);
    }

    // Most have no types, and are not worth a scan
    if (brace !== -1 && brace < end.offset) {
      for (const [from, to] of findTypesWithin(node, source)) {
        types.push({ start: toPoint(from), end: toPoint(to) });
      }
    }

    return SKIP;
  });

  return types;
};
