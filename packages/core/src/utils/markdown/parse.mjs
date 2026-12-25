import { EXIT, visit } from 'unist-util-visit';

import { normalizeTypeAnnotation } from '#plugins/type-annotations/mdast.mjs';
import getConfig from '#utils/configuration/index.mjs';
import { supportsRustTooling } from '#utils/platform/index.mjs';

import * as constants from './constants.mjs';
import { getProcessor } from './processor.mjs';

// A Markdown parser written in Rust
const satteriPromise = supportsRustTooling()
  ? import('satteri')
  : Promise.resolve();

/**
 * Whether a node is a bare or `<...>` URL, whose braces are part of it.
 *
 * @param {import('mdast').Nodes} node
 * @param {string} source
 * @returns {boolean}
 */
export const isURL = ({ type, position }, source) =>
  type === 'link' && source[position.start.offset] !== '[';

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
 * Finds the first type that opens in a text. It may close after it.
 *
 * @param {import('mdast').Text} text
 * @param {string} source
 * @returns {{ start: number, end: number } | undefined} Its offsets, braces included
 */
export const findType = ({ value, position }, source) => {
  if (!value.includes('{')) {
    return undefined;
  }

  const index = source
    .slice(position.start.offset)
    .search(constants.TYPE_OPENING);

  const start = position.start.offset + index;

  return index !== -1 && start < position.end.offset
    ? { start, end: findTypeEnd(source, start) }
    : undefined;
};

/**
 * The value of a text before the `{` at an offset of its source. The two can
 * differ, but not in their braces.
 *
 * @param {import('mdast').Text} text
 * @param {string} source
 * @param {number} offset
 * @returns {string}
 */
export const getValueBefore = ({ value, position }, source, offset) => {
  const parts = source.slice(position.start.offset, offset).split('{');

  return value.split('{', parts.length).join('{');
};

/**
 * The value of a text after the `}` that ends at an offset of its source.
 *
 * @param {import('mdast').Text} text
 * @param {string} source
 * @param {number} offset
 * @returns {string}
 */
export const getValueAfter = ({ value, position }, source, offset) => {
  const parts = source.slice(position.start.offset, offset).split('}');

  return value
    .split('}')
    .slice(parts.length - 1)
    .join('}');
};

/**
 * Splits the texts a type opens and closes in, often the same one, into the
 * text before it, the type, and the text after it.
 *
 * @param {import('mdast').Text} first
 * @param {import('mdast').Text} last
 * @param {{ start: number, end: number }} type
 * @param {string} source
 * @returns {Array<import('mdast').Nodes>}
 */
export const splitAtType = (first, last, { start, end }, source) => {
  const type = source.slice(start + 1, end - 1);
  const rest = { ...last.position.start, offset: end };

  const nodes = [
    { ...first, value: getValueBefore(first, source, start) },
    {
      type: 'typeAnnotation',
      value: normalizeTypeAnnotation(type.replace(constants.LINE_START, '\n')),
      position: { start: first.position.start, end: last.position.end },
    },
    {
      ...last,
      value: getValueAfter(last, source, end),
      position: { start: rest, end: last.position.end },
    },
  ];

  return nodes.filter(({ value }) => value);
};

/**
 * Replaces the types of a tree, which satteri reads as any other Markdown, with
 * `typeAnnotation` nodes.
 *
 * @param {import('mdast').Root} tree
 * @param {string} source
 * @returns {boolean} Whether it could: a type may overlap other Markdown
 */
export const restoreTypes = (tree, source) => {
  let restored = true;

  visit(tree, 'text', (first, index, parent) => {
    const type = isURL(parent, source) ? undefined : findType(first, source);

    if (!type) {
      return;
    }

    const lastIndex = parent.children.findIndex(
      ({ position }, at) => at >= index && position.end.offset >= type.end
    );
    const last = parent.children[lastIndex];

    if (last?.type !== 'text') {
      restored = false;

      return EXIT;
    }

    const nodes = splitAtType(first, last, type, source);

    parent.children.splice(index, lastIndex - index + 1, ...nodes);

    // On to the text after the type, which may have more
    return index + nodes.findIndex(node => node.type === 'typeAnnotation') + 1;
  });

  return restored;
};

/**
 * Parses Markdown, not MDX, with satteri. micromark parses it instead when
 * satteri has no binary, remark plugins are configured, which may extend its
 * syntax, or its types can't be restored.
 *
 * @param {string} source
 * @returns {Promise<import('mdast').Root>}
 */
export const parseMarkdown = async source => {
  const { remarkPlugins } = getConfig('ast').markdown;
  const satteri = await satteriPromise;

  const isSupported =
    satteri &&
    remarkPlugins.length === 0 &&
    !constants.ESCAPED_BRACE.test(source);

  if (isSupported) {
    const tree = satteri.markdownToMdast(source, {
      features: constants.SATTERI_FEATURES,
    });

    if (restoreTypes(tree, source)) {
      return tree;
    }
  }

  return getProcessor('ast').parse(source);
};
