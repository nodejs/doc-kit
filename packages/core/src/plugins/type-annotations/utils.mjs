import { findAndReplace } from 'mdast-util-find-and-replace';
import { u as createTree } from 'unist-builder';
import { visit } from 'unist-util-visit';

import { GFM_FEATURES } from '#utils/markdown/constants.mjs';
import { markdownToMdast } from '#utils/markdown/parse.mjs';
import { QUERIES } from '#utils/queries/constants.mjs';

import * as constants from './constants.mjs';
import { findTypes, trimLineStart } from './scan.mjs';

/**
 * Hides the punctuation of a line of a type. What the line starts with, such as
 * the marker of a block quote, isn't part of the type.
 *
 * @param {string} line
 * @returns {string}
 */
const maskLine = line => {
  const text = trimLineStart(line);
  const start = line.slice(0, line.length - text.length);

  const masked = text.replace(constants.PUNCTUATION, character =>
    String.fromCharCode(character.charCodeAt(0) + constants.MASK_OFFSET)
  );

  return start + masked;
};

/**
 * Hides types from a Markdown parser, keeping the offsets of the source.
 *
 * @param {string} source
 * @param {Array<import('unist').Position>} types
 * @returns {string}
 */
const maskTypes = (source, types) => {
  let masked = '';
  let offset = 0;

  for (const { start, end } of types) {
    const [first, ...lines] = source
      .slice(start.offset + 1, end.offset - 1)
      .split('\n');

    // A `>` on the line of the `{` is part of the type
    const content = [`{${first}`, ...lines].map(maskLine).join('\n').slice(1);

    masked += source.slice(offset, start.offset);
    masked += constants.TYPE_OPEN + content + constants.TYPE_CLOSE;
    offset = end.offset;
  }

  return masked + source.slice(offset);
};

/**
 * Gives a text back what `maskTypes` hid.
 *
 * @param {string} value
 * @returns {string}
 */
const unmask = value =>
  value
    .replace(constants.MASKED_PUNCTUATION, character =>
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
const normalizeType = type =>
  type
    .replace(QUERIES.whitespace, ' ')
    .trim()
    .replace(constants.CHARACTER_ESCAPE, '$1')
    .replace(constants.UNION_SEPARATOR, ' | ');

/**
 * Turns the masked types of a tree into `typeAnnotation` nodes.
 *
 * @param {import('mdast').Root} tree
 * @param {string} source
 * @param {Array<import('unist').Position>} types
 */
const annotateTypes = (tree, source, types) => {
  let next = 0;

  /**
   * @param {string} _
   * @param {string} content
   * @param {import('mdast-util-find-and-replace').RegExpMatchObject} match
   */
  const createAnnotation = (_, content, { stack }) => {
    const text = stack.at(-1);

    // Types that aren't in a text, such as those in a URL, are skipped
    while (types[next]?.start.offset < text.position?.start.offset) {
      next++;
    }

    const position = types[next++];

    return createTree(
      'typeAnnotation',
      { position },
      normalizeType(unmask(content))
    );
  };

  /**
   * Whether a node is a bare URL, whose braces are part of it: the other links
   * start with a `[`.
   *
   * @param {import('mdast').Nodes} node
   */
  const isURL = ({ type, position }) =>
    type === 'link' && source[position?.start.offset] !== '[';

  findAndReplace(tree, [constants.MASKED_TYPE, createAnnotation], {
    ignore: isURL,
  });
};

/**
 * Parses Markdown, turning its types into `typeAnnotation` nodes. They are
 * hidden from the parser, which would read `{Array<*>}` as Markdown.
 *
 * @param {string} markdown
 * @param {(source: string) => import('mdast').Root} parse
 * @returns {import('mdast').Root}
 */
export const parseWithTypes = (markdown, parse) => {
  // Parsers drop it, and so would not count it in their offsets
  const source = markdown.replace(constants.BYTE_ORDER_MARK, '');

  if (!source.includes('{')) {
    return parse(source);
  }

  // What is in a paragraph doesn't change where it is, so a first tree tells
  // where types can be
  const outline = markdownToMdast(source, { features: GFM_FEATURES });
  const types = findTypes(source, outline);
  const tree = parse(maskTypes(source, types));

  annotateTypes(tree, source, types);

  // What is left is not in a text, such as the title of a link
  visit(tree, node => {
    for (const [key, value] of Object.entries(node)) {
      if (typeof value === 'string') {
        node[key] = unmask(value);
      }
    }
  });

  return tree;
};
