import { findAndReplace } from 'mdast-util-find-and-replace';
import { u as createTree } from 'unist-builder';
import { SKIP, visit } from 'unist-util-visit';

import { QUERIES } from '#utils/queries/constants.mjs';

import * as constants from './constants.mjs';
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
 * Hides the punctuation of a text from a Markdown parser.
 *
 * @param {string} text
 * @returns {string}
 */
const mask = text =>
  text.replace(constants.PUNCTUATION, c =>
    shiftCharacter(c, constants.MASK_OFFSET)
  );

/**
 * Gives a text back what was hidden, the braces of its types included.
 *
 * @param {string} text
 * @returns {string}
 */
const unmask = text =>
  text
    .replaceAll(constants.TYPE_OPEN, '{')
    .replaceAll(constants.TYPE_CLOSE, '}')
    .replace(constants.MASKED_PUNCTUATION, c =>
      shiftCharacter(c, -constants.MASK_OFFSET)
    );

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
    masked += constants.TYPE_OPEN + maskType(type) + constants.TYPE_CLOSE;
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
    .replace(constants.CHARACTER_ESCAPE, '$1')
    .replace(constants.UNION_SEPARATOR, ' | ');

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

  visit(tree, constants.INLINE_CONTAINERS, node => {
    const { start, end } = node.position;

    // Any that an earlier node had, but not in its text
    while (types[next]?.start.offset < start.offset) {
      next++;
    }

    // Most have no types, and are not worth a search
    if (types[next]?.start.offset < end.offset) {
      findAndReplace(node, [constants.MASKED_TYPE, createAnnotation], {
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
 * @param {(source: string) => import('mdast').Root} parse
 * @returns {import('mdast').Root}
 */
export const parseWithTypes = (markdown, parse) => {
  // Parsers drop it, and so would not count it in their offsets
  const source = markdown.replace(constants.BYTE_ORDER_MARK, '');

  const tree = parse(source);
  const types = findTypes(source, tree);

  if (types.length === 0) {
    return tree;
  }

  // Parsed again without the types, whose `{Array<*>}` was read as Markdown
  const annotated = parse(maskTypes(source, types));

  if (annotateTypes(annotated, source, types)) {
    return annotated;
  }

  // In rare cases one is not in a text, as micromark finds some bare URLs without
  // telling where
  visit(annotated, node => {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') {
        node[key] = unmask(value);
      }
    }
  });

  return annotated;
};
