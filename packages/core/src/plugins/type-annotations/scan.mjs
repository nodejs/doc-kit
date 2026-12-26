import { visit } from 'unist-util-visit';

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
  TYPE_START_PUNCTUATION.has(character);

/**
 * Whether what is between two braces is a type, from how it starts.
 *
 * @param {string} content
 * @returns {boolean}
 */
const isType = content =>
  isTypeStart(content.split('\n').map(trimLineStart).join('')[0]);

/**
 * Whether the braces of a node are part of it, rather than types: it has no
 * text, as code, or its text is a URL or the name of a definition.
 *
 * @param {import('mdast').Nodes} node
 * @param {string} source
 * @returns {boolean}
 */
const isSyntax = ({ type, children, position, referenceType }, source) =>
  !children?.length ||
  // Other links start with a `[`
  (type === 'link' && source[position.start.offset] !== '[') ||
  (type === 'linkReference' && referenceType !== 'full');

/**
 * Finds what isn't text within a node, such as code, HTML, and what other
 * plugins add.
 *
 * @param {import('mdast').Parents} parent
 * @param {string} source
 * @returns {Generator<{ start: number, end: number }>} Offsets, in order
 */
const findSyntax = function* ({ children }, source) {
  for (const child of children) {
    // Plugins that split texts leave them without a position
    if (child.type === 'text' || !child.position) {
      continue;
    }

    const end = child.position.end.offset;

    if (isSyntax(child, source)) {
      yield { start: child.position.start.offset, end };
    } else {
      yield* findSyntax(child, source);

      // What follows its text, such as the URL of a link
      yield { start: child.children.at(-1).position?.end.offset ?? end, end };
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
 * Finds the types of a document: balanced braces in its text that are neither
 * escaped, nor a template literal's `${`.
 *
 * @param {string} source
 * @param {import('mdast').Root} tree - What the source parses into, types aside
 * @returns {Array<import('unist').Position>} Where each is, braces included
 */
export const findTypes = (source, tree) => {
  const toPoint = createPointer(source);
  const types = [];

  visit(tree, INLINE_CONTAINERS, node => {
    const limit = node.position.end.offset;
    const syntax = [...findSyntax(node, source)];

    let { offset } = node.position.start;

    while (offset < limit) {
      // What a type spans was part of it, rather than syntax
      while (syntax[0]?.start < offset) {
        syntax.shift();
      }

      if (syntax[0]?.start === offset) {
        offset = Math.max(syntax.shift().end, offset);
        continue;
      }

      // An escaped brace, or a backslash that then doesn't escape one
      if (source[offset] === '\\' && '\\{'.includes(source[offset + 1])) {
        offset += 2;
        continue;
      }

      // `${` is prose about template literals
      const opens = source[offset] === '{' && source[offset - 1] !== '$';
      const end = opens && findTypeEnd(source, offset, limit);

      if (end && isType(source.slice(offset + 1, end - 1))) {
        types.push({ start: toPoint(offset), end: toPoint(end) });

        // Braces within a type are part of it
        offset = end;
      } else {
        offset++;
      }
    }
  });

  return types;
};
