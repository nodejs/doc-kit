import { findAndReplace } from 'mdast-util-find-and-replace';
import { u as createTree } from 'unist-builder';
import { SKIP, visit } from 'unist-util-visit';

import { QUERIES } from '#utils/queries/constants.mjs';

import {
  BYTE_ORDER_MARK,
  CHARACTER_ESCAPE,
  INLINE_CONTAINERS,
  MASKED,
  MASKED_TYPE,
  MASK_OFFSET,
  TYPE_CLOSE,
  TYPE_OPEN,
  UNION_SEPARATOR,
  VISIBLE,
} from './constants.mjs';
import { findTypes, isBareURL, trimLineStart } from './scan.mjs';

/**
 * Moves a character to another code, by an offset.
 *
 * @param {string} character
 * @param {number} offset
 * @returns {string}
 */
const shiftCharacter = (character, offset) =>
  String.fromCharCode(character.charCodeAt(0) + offset);

/**
 * Hides a line of a type from a Markdown parser.
 *
 * @param {string} text
 * @returns {string}
 */
const mask = text => text.replace(VISIBLE, c => shiftCharacter(c, MASK_OFFSET));

/**
 * Gives a text back what was hidden, the braces of its types included.
 *
 * @param {string} text
 * @returns {string}
 */
const unmask = text =>
  text
    .replaceAll(TYPE_OPEN, '{')
    .replaceAll(TYPE_CLOSE, '}')
    .replace(MASKED, c => shiftCharacter(c, -MASK_OFFSET));

/**
 * Hides a type from a Markdown parser. The block quote markers its lines start
 * with aren't part of it.
 *
 * @param {string} type - What is between its braces
 * @returns {string}
 */
const maskType = type => {
  const [first, ...lines] = type.split('\n');

  const masked = lines.map(line => {
    const text = trimLineStart(line);

    return line.slice(0, line.length - text.length) + mask(text);
  });

  return [mask(first), ...masked].join('\n');
};

/**
 * Hides the types of a source from a Markdown parser. Each character stays one,
 * so that the positions of the source hold.
 *
 * @param {string} source
 * @param {Array<import('unist').Position>} types
 * @returns {string}
 */
const maskTypes = (source, types) => {
  let masked = '';
  let offset = 0;

  for (const { start, end } of types) {
    const type = source.slice(start.offset + 1, end.offset - 1);

    masked += source.slice(offset, start.offset);
    masked += TYPE_OPEN + maskType(type) + TYPE_CLOSE;
    offset = end.offset;
  }

  return masked + source.slice(offset);
};

/**
 * The canonical form of a type: on a single line, unescaped, with spaced union
 * separators.
 *
 * @param {string} type - What is between its braces
 * @returns {string}
 */
const normalizeType = type =>
  type
    .replace(QUERIES.whitespace, ' ')
    .trim()
    .replace(CHARACTER_ESCAPE, '$1')
    .replace(UNION_SEPARATOR, ' | ');

/**
 * Turns the hidden types of a tree into `typeAnnotation` nodes.
 *
 * @param {import('mdast').Root} tree
 * @param {string} source
 * @param {Array<import('unist').Position>} types - In the order of the tree
 * @returns {boolean} Whether it found all of them
 */
const annotateTypes = (tree, source, types) => {
  let next = 0;
  let found = 0;

  /**
   * Creates the node of a hidden type, at the position it has in the source.
   *
   * @param {string} _ - The type with its braces
   * @param {string} type - What is between them, still hidden
   * @returns {import('mdast').Nodes}
   */
  const createAnnotation = (_, type) => {
    found++;

    return createTree(
      'typeAnnotation',
      { position: types[next++] },
      normalizeType(unmask(type))
    );
  };

  /**
   * Leaves bare URLs as they are, as their braces are part of them.
   *
   * @param {import('mdast').Nodes} node
   * @returns {boolean}
   */
  const ignore = node => isBareURL(node, source);

  visit(tree, INLINE_CONTAINERS, node => {
    // Nodes that plugins add have none
    if (!node.position) {
      return SKIP;
    }

    const { start, end } = node.position;

    // Any that an earlier node had, but not in its text
    while (types[next]?.start.offset < start.offset) {
      next++;
    }

    // Most have no types, and are not worth a search
    if (types[next]?.start.offset < end.offset) {
      findAndReplace(node, [MASKED_TYPE, createAnnotation], {
        ignore,
      });
    }

    return SKIP;
  });

  return found === types.length;
};

/**
 * Parses Markdown, turning its types into `typeAnnotation` nodes.
 *
 * @param {string} markdown
 * @param {(source: string) => import('mdast').Root | Promise<import('mdast').Root>} parse
 * @returns {Promise<import('mdast').Root>}
 */
export const parseWithTypes = async (markdown, parse) => {
  // Parsers drop it, and so would not count it in their offsets
  const source = markdown.replace(BYTE_ORDER_MARK, '');

  const tree = await parse(source);
  const types = findTypes(source, tree);

  if (types.length === 0) {
    return tree;
  }

  // Parsed again without the types, whose `{Array<*>}` was read as Markdown
  const annotated = await parse(maskTypes(source, types));

  if (annotateTypes(annotated, source, types)) {
    return annotated;
  }

  // One may not be in a text with a parser that gives some nodes, such as bare
  // URLs, no position
  visit(annotated, node => {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') {
        node[key] = unmask(value);
      }
    }
  });

  return annotated;
};
