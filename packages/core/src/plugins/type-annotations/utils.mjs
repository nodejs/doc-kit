import { findAndReplace } from 'mdast-util-find-and-replace';
import { u as createTree } from 'unist-builder';
import { visit } from 'unist-util-visit';

import { QUERIES } from '#utils/queries/constants.mjs';

import * as constants from './constants.mjs';
import { findTypes, trimLineStart } from './scan.mjs';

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
  text.replace(constants.PUNCTUATION, character =>
    shiftCharacter(character, constants.MASK_OFFSET)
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
    .replace(constants.MASKED_PUNCTUATION, character =>
      shiftCharacter(character, -constants.MASK_OFFSET)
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
 * @param {Array<import('unist').Position>} types - In the order of the tree
 */
const annotateTypes = (tree, types) => {
  const positions = types.values();

  findAndReplace(tree, [
    constants.MASKED_TYPE,
    /**
     * @param {string} _
     * @param {string} type
     */
    (_, type) =>
      createTree(
        'typeAnnotation',
        { position: positions.next().value },
        normalizeType(unmask(type))
      ),
  ]);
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

  annotateTypes(annotated, types);

  // In rare cases a type is hidden outside of a text, as micromark finds some
  // bare URLs without telling where
  visit(annotated, node => {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') {
        node[key] = unmask(value);
      }
    }
  });

  return annotated;
};
