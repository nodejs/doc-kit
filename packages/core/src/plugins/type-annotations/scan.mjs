import { SKIP, visit } from 'unist-util-visit';

import {
  INERT_PAIRS,
  INLINE_CONTAINERS,
  TYPE_START_PUNCTUATION,
} from './constants.mjs';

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
 * Finds the end of the type that a `{` opens.
 *
 * @param {string} source
 * @param {number} start - The offset of the `{`
 * @param {number} limit - The offset to stop at
 * @returns {number | undefined} The offset after its `}`, if there is a type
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
      return isType(source.slice(start + 1, offset)) ? offset + 1 : undefined;
    }
  }

  return undefined;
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
 * Finds the types of a node: balanced braces in its text.
 *
 * @param {import('mdast').Parents} node
 * @param {string} source
 * @returns {Generator<[start: number, end: number]>} Offsets, braces included
 */
const findTypesWithin = function* (node, source) {
  const syntax = new Map(findSyntax(node, source));
  const limit = node.position.end.offset;

  let { offset } = node.position.start;

  // What follows the text of the node, such as the attributes of a directive
  const textEnd = node.children.length
    ? node.children.at(-1).position?.end.offset
    : offset;

  if (textEnd < limit) {
    syntax.set(textEnd, limit);
  }

  while (offset < limit) {
    // Code, a URL, and the like
    if (syntax.has(offset)) {
      offset = syntax.get(offset);
      continue;
    }

    const end =
      source[offset] === '{' ? findTypeEnd(source, offset, limit) : undefined;

    // What a type spans is part of it, even if it was read as syntax
    if (end) {
      yield [offset, end];
      offset = end;
      continue;
    }

    // The second character of a pair, such as an escaped `{`, opens nothing
    offset += INERT_PAIRS.has(source.slice(offset, offset + 2)) ? 2 : 1;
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
