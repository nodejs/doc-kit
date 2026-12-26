// Finds types in Markdown source, as a parser may split one into several nodes
import { QUERIES } from '#utils/queries/constants.mjs';

import * as constants from './constants.mjs';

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
 * What is between the braces of a type, on a single line.
 *
 * @param {string} type
 * @returns {string}
 */
const joinLines = type => {
  const [first, ...lines] = type.split('\n');

  return [first, ...lines.map(trimLineStart)].join(' ').trim();
};

/**
 * The canonical form of a type: on a single line, unescaped, with spaced union
 * separators.
 *
 * @param {string} type - What is between its braces
 * @returns {string}
 */
export const normalizeType = type =>
  joinLines(type)
    .replace(QUERIES.whitespace, ' ')
    .replace(constants.CHARACTER_ESCAPE, '$1')
    .replace(constants.UNION_SEPARATOR, ' | ');

/**
 * The offsets of the `{` within a span of the source.
 *
 * @param {string} source
 * @param {import('unist').Position} position
 * @returns {Generator<number>}
 */
export const findOpenings = function* (source, { start, end }) {
  let offset = source.indexOf('{', start.offset);

  while (offset !== -1 && offset < end.offset) {
    yield offset;

    offset = source.indexOf('{', offset + 1);
  }
};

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
 * Whether braces hold a type: they close, are neither escaped nor of a template
 * literal's `${`, and what is between them starts like one.
 *
 * @param {string} source
 * @param {{ start: number, end: number }} braces
 * @returns {boolean}
 */
export const isType = (source, { start, end }) =>
  end !== Infinity &&
  source[start - 1] !== '$' &&
  !isEscaped(source, start) &&
  isTypeStart(joinLines(source.slice(start + 1, end - 1))[0]);
