// Finds the types of Markdown source, before it is parsed
import { TYPE_START_PUNCTUATION } from './constants.mjs';

/**
 * Removes the indentation and block quote markers a line starts with.
 *
 * @param {string} line
 * @returns {string}
 */
const trimLineStart = line => {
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
 * @returns {number} `Infinity` when nothing closes it
 */
const findTypeEnd = (source, start) => {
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
  TYPE_START_PUNCTUATION.has(character);

/**
 * Whether what is between two braces is a type: it starts like one, and stays
 * within its paragraph.
 *
 * @param {string} content
 * @returns {boolean}
 */
const isType = content => {
  const lines = content.split('\n').map(trimLineStart);

  return lines.slice(1, -1).every(Boolean) && isTypeStart(lines.join('')[0]);
};

/**
 * Finds the offset after the code that backticks open, as braces in it are not
 * types. Only a fence, of three or more, goes over a blank line.
 *
 * @param {string} source
 * @param {number} start - The offset of the first backtick
 * @returns {number} The offset after the opening backticks when nothing closes them
 */
const findCodeEnd = (source, start) => {
  let open = start;

  while (source[open] === '`') {
    open++;
  }

  const ticks = source.slice(start, open);

  let close = source.indexOf(ticks, open);

  // Only a run of the same length closes it
  while (close !== -1 && source[close + ticks.length] === '`') {
    while (source[close] === '`') {
      close++;
    }

    close = source.indexOf(ticks, close);
  }

  const lines = source.slice(open, close).split('\n').slice(1, -1);
  const closes = ticks.length > 2 || lines.map(trimLineStart).every(Boolean);

  return close !== -1 && closes ? close + ticks.length : open;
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
 * Finds the types of Markdown source: balanced braces that are neither code,
 * escaped, nor a template literal's `${`.
 *
 * @param {string} source
 * @returns {Array<import('unist').Position>} Where each is, braces included
 */
export const findTypes = source => {
  const toPoint = createPointer(source);
  const types = [];

  for (let offset = 0; offset < source.length; offset++) {
    if (source[offset] === '\\') {
      offset++;
    } else if (source[offset] === '`') {
      offset = findCodeEnd(source, offset) - 1;
    } else if (source[offset] === '{' && source[offset - 1] !== '$') {
      const end = findTypeEnd(source, offset);

      if (end !== Infinity && isType(source.slice(offset + 1, end - 1))) {
        types.push({ start: toPoint(offset), end: toPoint(end) });
        offset = end - 1;
      }
    }
  }

  return types;
};
