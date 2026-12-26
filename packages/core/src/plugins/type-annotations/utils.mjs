import { u as createTree } from 'unist-builder';
import { visit } from 'unist-util-visit';

import { QUERIES } from '#utils/queries/constants.mjs';

import * as constants from './constants.mjs';
import { findTypes } from './scan.mjs';

/**
 * Hides what is between the braces of a type from the Markdown parser. Block
 * quote markers are kept, and each character stays one, so offsets hold.
 *
 * @param {string} content
 * @returns {string}
 */
const maskContent = content => {
  let lineStart = false;

  return Array.from(content.split(''), character => {
    const isMarker = lineStart && character === '>';

    lineStart =
      character === '\n' || (lineStart && (isMarker || !character.trim()));

    return isMarker || !constants.MASKED_PUNCTUATION.has(character)
      ? character
      : String.fromCharCode(constants.MASK_OFFSET + character.charCodeAt(0));
  }).join('');
};

/**
 * @param {string} source
 * @param {Array<import('unist').Position>} types
 * @returns {string} The source, with its types hidden from the parser
 */
const maskTypes = (source, types) => {
  let masked = '';
  let last = 0;

  for (const { start, end } of types) {
    const content = source.slice(start.offset + 1, end.offset - 1);

    masked +=
      source.slice(last, start.offset) +
      constants.TYPE_OPEN +
      maskContent(content) +
      constants.TYPE_CLOSE;

    last = end.offset;
  }

  return masked + source.slice(last);
};

/**
 * @param {string} value
 * @returns {string} The value as it was written
 */
const unmask = value =>
  value
    .replace(constants.MASKED, character =>
      String.fromCharCode(character.charCodeAt(0) - constants.MASK_OFFSET)
    )
    .replaceAll(constants.TYPE_OPEN, '{')
    .replaceAll(constants.TYPE_CLOSE, '}');

/**
 * The canonical form of a type: on a single line, unescaped, with spaced union
 * separators.
 *
 * @param {string} type - What is between its braces
 * @returns {string}
 */
export const normalizeType = type =>
  type
    .replace(QUERIES.whitespace, ' ')
    .trim()
    .replace(constants.CHARACTER_ESCAPE, '$1')
    .replace(constants.UNION_SEPARATOR, ' | ');

/**
 * Splits a text into its types and what is around them.
 *
 * @param {import('mdast').Text} text
 * @param {Array<import('unist').Position>} types - Those of the whole source
 * @returns {Array<import('mdast').Nodes>}
 */
const splitText = ({ value, position }, types) => {
  // Text, type, text, type, ..., text
  const parts = value.split(constants.MASKED_TYPE);

  // Some plugins make texts that have no position
  const within = position
    ? types.filter(
        ({ start }) =>
          start.offset >= position.start.offset &&
          start.offset < position.end.offset
      )
    : [];

  return parts.flatMap((part, index) => {
    const isType = index % 2 === 1;
    const previous = within[Math.floor((index - 1) / 2)];
    const next = within[Math.floor(index / 2)];

    if (isType) {
      const node = createTree('typeAnnotation', normalizeType(unmask(part)));

      return next ? { ...node, position: next } : node;
    }

    if (!part) {
      return [];
    }

    const node = createTree('text', unmask(part));
    const start = previous?.end ?? position?.start;
    const end = next?.start ?? position?.end;

    return position ? { ...node, position: { start, end } } : node;
  });
};

/**
 * Parses Markdown, turning its types into `typeAnnotation` nodes.
 *
 * @param {string} markdown
 * @param {(source: string) => import('mdast').Root} parse
 * @returns {import('mdast').Root}
 */
export const parseWithTypes = (markdown, parse) => {
  // Parsers drop it, and so would not count it in their offsets
  const source = markdown.replace(constants.BYTE_ORDER_MARK, '');
  const types = findTypes(source);
  const tree = parse(maskTypes(source, types));

  visit(tree, (node, index, parent) => {
    // Braces in a bare URL, which is its own text, are not types

    if (
      node.type === 'text' &&
      constants.MASKED_TYPE.test(node.value) &&
      !(parent.type === 'link' && parent.url.endsWith(unmask(node.value)))
    ) {
      const nodes = splitText(node, types);

      parent.children.splice(index, 1, ...nodes);

      return index + nodes.length;
    }

    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') {
        node[key] = unmask(value);
      }
    }

    return undefined;
  });

  return tree;
};
