import { visit } from 'unist-util-visit';

import {
  BACKTICKS,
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
 * Finds the offset after the code that backticks open, as braces in it are not
 * types.
 *
 * @param {string} source
 * @param {number} start - The offset of the first backtick
 * @param {number} limit - The offset to stop at
 * @returns {number} The offset after the backticks when nothing closes them
 */
const findCodeEnd = (source, start, limit) => {
  const [ticks, ...runs] = source.slice(start, limit).matchAll(BACKTICKS);

  // Only a run of the same length closes it
  const close = runs.find(([run]) => run.length === ticks[0].length);

  return start + (close?.index ?? 0) + ticks[0].length;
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
 * code, escaped, nor a template literal's `${`.
 *
 * @param {string} source
 * @param {import('mdast').Root} tree - The source as parsed without its types,
 * for where its text is: what is within a paragraph doesn't change that
 * @returns {Array<import('unist').Position>} Where each is, braces included
 */
export const findTypes = (source, tree) => {
  const toPoint = createPointer(source);
  const types = [];

  visit(tree, INLINE_CONTAINERS, ({ position }) => {
    const limit = position.end.offset;

    let { offset } = position.start;

    while (offset < limit) {
      const character = source[offset];

      const end =
        character === '{' && source[offset - 1] !== '$'
          ? findTypeEnd(source, offset, limit)
          : undefined;

      if (end && isType(source.slice(offset + 1, end - 1))) {
        types.push({ start: toPoint(offset), end: toPoint(end) });
        offset = end;
      } else if (character === '`') {
        offset = findCodeEnd(source, offset, limit);
      } else {
        // An escaped character is skipped too
        offset += character === '\\' ? 2 : 1;
      }
    }
  });

  return types;
};
