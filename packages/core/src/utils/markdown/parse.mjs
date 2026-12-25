import { EXIT, visit } from 'unist-util-visit';

import { normalizeTypeAnnotation } from '#plugins/type-annotations/mdast.mjs';
import getConfig from '#utils/configuration/index.mjs';

import { getProcessor } from './processor.mjs';

// The architectures satteri, a Rust parser, has binaries for. Node.js builds its
// docs on others too, where micromark parses instead
const SATTERI_ARCHITECTURES = ['x64', 'arm64'];

const hasSatteri =
  SATTERI_ARCHITECTURES.includes(process.arch) && process.platform !== 'sunos';

const satteri = hasSatteri && (await import('satteri'));

const SATTERI_FEATURES = { gfm: true, frontmatter: false };

// Escapes and entities that stand for a brace
const ESCAPED_BRACE = /\\[{}]|&(?:#0*12[35]|#x0*7[bd]|[lr]cub|[lr]brace);/i;

// What a line within a block quote starts with
const LINE_START = /\n[ \t>]+/g;

// A `{` that opens a type, as `syntax.mjs` defines it
const TYPE_OPENING = /(?<!\$)\{[ \t\r\n]*[\w$([{<'"`\-&|\\\u0080-\uffff]/g;

/**
 * Finds the offset after the `}` closing a type.
 *
 * @param {string} source
 * @param {number} start - The offset of its `{`
 * @returns {number}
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
 * Replaces the types of a tree, which satteri reads as any other Markdown, with
 * `typeAnnotation` nodes.
 *
 * @param {import('mdast').Root} tree
 * @param {string} source
 * @returns {boolean} Whether it could: a type may overlap other Markdown
 */
const restoreTypes = (tree, source) => {
  let restored = true;

  visit(tree, 'text', (first, index, { type, position, children }) => {
    const { start, end } = first.position;

    // The braces of a bare or `<...>` URL are part of it
    const isURL = type === 'link' && source[position.start.offset] !== '[';

    if (isURL || !first.value.includes('{')) {
      return;
    }

    TYPE_OPENING.lastIndex = start.offset;

    const typeStart = TYPE_OPENING.exec(source)?.index ?? Infinity;

    if (typeStart >= end.offset) {
      return;
    }

    // The type may span other nodes, up to the text with its `}`
    const typeEnd = findTypeEnd(source, typeStart);
    const lastIndex = children.findIndex(
      (child, at) => at >= index && child.position.end.offset >= typeEnd
    );
    const last = children[lastIndex];

    if (last?.type !== 'text') {
      restored = false;

      return EXIT;
    }

    // A text can differ from its source, but both have the same braces
    const opened = source.slice(start.offset, typeStart).split('{');
    const closed = source.slice(last.position.start.offset, typeEnd).split('}');
    const value = source.slice(typeStart + 1, typeEnd - 1);

    const annotation = {
      type: 'typeAnnotation',
      value: normalizeTypeAnnotation(value.replace(LINE_START, '\n')),
      position: { start, end: last.position.end },
    };

    const nodes = [
      { ...first, value: first.value.split('{', opened.length).join('{') },
      annotation,
      {
        ...last,
        value: last.value
          .split('}')
          .slice(closed.length - 1)
          .join('}'),
        position: {
          start: { ...last.position.start, offset: typeEnd },
          end: last.position.end,
        },
      },
    ].filter(node => node.value);

    children.splice(index, lastIndex - index + 1, ...nodes);

    // On to the text after it, which may have more
    return index + nodes.indexOf(annotation) + 1;
  });

  return restored;
};

/**
 * Parses Markdown, not MDX, with satteri. micromark parses it instead when
 * satteri has no binary, remark plugins are configured, which may extend its
 * syntax, or its types can't be restored.
 *
 * @param {string} source
 * @returns {import('mdast').Root}
 */
export const parseMarkdown = source => {
  const { remarkPlugins } = getConfig('ast').markdown;

  if (satteri && !remarkPlugins.length && !ESCAPED_BRACE.test(source)) {
    const tree = satteri.markdownToMdast(source, {
      features: SATTERI_FEATURES,
    });

    if (restoreTypes(tree, source)) {
      return tree;
    }
  }

  return getProcessor('ast').parse(source);
};
