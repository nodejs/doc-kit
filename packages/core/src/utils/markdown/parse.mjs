import { normalizeTypeAnnotation } from '#plugins/type-annotations/mdast.mjs';
import getConfig from '#utils/configuration/index.mjs';

import { getProcessor } from './processor.mjs';

// A Rust parser, several times faster than micromark. It is optional, as it
// has no binary for every platform Node.js builds its docs on
const satteri = await import('satteri').catch(() => null);

const SATTERI_FEATURES = { gfm: true, frontmatter: false };

const BRACE = /([{}])/;
const BRACE_ENTITY = /&(?:#0*12[35]|#x0*7[bd]|[lr]cub|[lr]brace);/i;

// What a line within a block quote starts with
const LINE_START = /\n[ \t>]+/g;

// A `{` that opens a type, as `syntax.mjs` defines it
const TYPE_OPENING = /(?<![\\$])\{\s*[\w$([{<'"`\-&|\\\u0080-\uffff]/y;

/**
 * Finds the end of the type annotation opened at an offset.
 *
 * @param {string} source
 * @param {number} start
 * @returns {number} `-1` when there is no annotation at the offset
 */
const findTypeEnd = (source, start) => {
  TYPE_OPENING.lastIndex = start;

  if (!TYPE_OPENING.test(source)) {
    return -1;
  }

  let depth = 0;

  for (let at = start; at < source.length; at++) {
    if (source[at] === '{') {
      depth++;
    } else if (source[at] === '}' && --depth === 0) {
      return at + 1;
    }
  }

  return -1;
};

/**
 * Splits a text node before and after each of its braces.
 *
 * @param {import('mdast').Text} node
 * @param {string} source
 * @returns {Array<import('mdast').Text>}
 */
const splitAtBraces = (node, source) => {
  const { start, end } = node.position;
  const written = source.slice(start.offset, end.offset).split(BRACE);
  const values = node.value.split(BRACE);

  let offset = start.offset;

  const parts = values.map((value, index) => {
    const from = offset;

    offset += written[index].length;

    return {
      type: 'text',
      value,
      position: { start: { ...start, offset: from }, end: { ...end, offset } },
    };
  });

  return parts.filter(({ value }) => value);
};

/**
 * Creates the node of a type annotation from what is between its braces.
 *
 * @param {import('mdast').Text} opening - Its opening brace
 * @param {string} type
 */
const createType = ({ position }, type) => ({
  type: 'typeAnnotation',
  value: normalizeTypeAnnotation(type.replace(LINE_START, '\n')),
  position,
});

/**
 * Replaces the type annotations within a node, which satteri read as Markdown,
 * with `typeAnnotation` nodes of what the source has between their braces.
 *
 * @param {import('mdast').Nodes} node
 * @param {string} source
 * @returns {boolean} Whether it could, as an annotation may overlap Markdown
 */
const restoreTypes = (node, source) => {
  // The braces of a bare or `<...>` URL are part of it
  const isURL =
    node.type === 'link' && source[node.position.start.offset] !== '[';

  if (!node.children || isURL) {
    return true;
  }

  const children = [];
  let typeEnd = 0;

  for (const child of node.children) {
    const parts =
      child.type === 'text' ? splitAtBraces(child, source) : [child];
    let text;

    for (const part of parts) {
      const { start, end } = part.position;

      // Part of the last annotation
      if (end.offset <= typeEnd) {
        continue;
      }

      if (start.offset < typeEnd || !restoreTypes(part, source)) {
        return false;
      }

      const closing =
        part.value === '{' ? findTypeEnd(source, start.offset) : -1;

      if (part.type === 'text' && closing !== -1) {
        children.push(
          createType(part, source.slice(start.offset + 1, closing - 1))
        );
        typeEnd = closing;
        text = undefined;
      } else if (text) {
        text.value += part.value;
      } else {
        children.push(part);
        text = part;
      }
    }
  }

  node.children = children;

  return typeEnd <= node.position.end.offset;
};

/**
 * Parses Markdown, not MDX, with satteri. micromark parses it instead when
 * satteri isn't installed, remark plugins are configured, which may extend its
 * syntax, or an annotation overlaps other Markdown.
 *
 * @param {string} source
 * @returns {import('mdast').Root}
 */
export const parseMarkdown = source => {
  const { remarkPlugins } = getConfig('ast').markdown;

  if (satteri && !remarkPlugins.length && !BRACE_ENTITY.test(source)) {
    const tree = satteri.markdownToMdast(source, {
      features: SATTERI_FEATURES,
    });

    if (restoreTypes(tree, source)) {
      return tree;
    }
  }

  return getProcessor('ast').parse(source);
};
