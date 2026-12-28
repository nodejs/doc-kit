import { toString } from 'hast-util-to-string';
import { SKIP, visit } from 'unist-util-visit';

import { LANGUAGE_PREFIX, META_REGEX } from './constants.mjs';
import { createHighlighter } from './highlighter.mjs';

/**
 * The options of the highlighting plugin.
 *
 * @typedef {Object} HighlightOptions
 * @property {Array<import('@pierre/highlights').Language>} [langs] - More languages
 * @property {{ light?: import('@pierre/highlights').Theme, dark?: import('@pierre/highlights').Theme }} [themes] - The light and dark themes, or only one of them, shown in both color schemes
 */

/**
 * Parses the metadata of a code block, e.g. `displayName="main.js" active`.
 *
 * @param {import('hast').Element} code - Its `<code>`
 * @returns {Record<string, string | true>}
 */
const parseMeta = code =>
  Object.fromEntries(
    [...(code.data?.meta ?? '').matchAll(META_REGEX)].map(
      ([, key, quoted, value]) => [key, quoted ?? value ?? true]
    )
  );

/**
 * Gets the `<code>` of a code block.
 *
 * @param {import('hast').Nodes} [node]
 * @returns {import('hast').Element | undefined}
 */
const getCode = node => {
  const child = node?.tagName === 'pre' ? node.children[0] : undefined;

  return child?.tagName === 'code' ? child : undefined;
};

/**
 * Gets the language of a code block, as its class name tells.
 *
 * @param {import('hast').Element} code - Its `<code>`
 * @returns {string | undefined}
 */
const getLanguage = code =>
  code.properties.className
    ?.find(name => String(name).startsWith(LANGUAGE_PREFIX))
    ?.slice(LANGUAGE_PREFIX.length);

/**
 * Groups consecutive code blocks as tabs.
 *
 * @param {import('hast').Root} tree
 */
const groupCodeTabs = tree =>
  visit(tree, 'element', (node, index, parent) => {
    const blocks = [];
    let end = index;

    while (getCode(parent.children[end])) {
      blocks.push(parent.children[end]);

      // The blocks may have a line break between them
      end += parent.children[end + 1]?.type === 'text' ? 2 : 1;
    }

    if (blocks.length < 2) {
      return;
    }

    const metas = blocks.map(block => parseMeta(getCode(block)));
    const groupId = metas.findLast(meta => meta.groupId)?.groupId;
    const active = metas.findLastIndex(meta => meta.active === 'true');

    parent.children.splice(index, end - index, {
      type: 'element',
      tagName: groupId ? 'CodeTabsWithHash' : 'CodeTabs',
      properties: {
        languages: blocks
          .map(block => getLanguage(getCode(block)) ?? 'text')
          .join('|'),
        displayNames: metas
          .map(({ displayName = '' }) =>
            String(displayName).replaceAll('|', '')
          )
          .join('|'),
        defaultTab: String(Math.max(active, 0)),
        groupId,
      },
      children: blocks,
    });

    return SKIP;
  });

/**
 * Loads the rehype plugin highlighting code blocks, in every language
 * Highlights bundles, and grouping consecutive ones as tabs. The plugin
 * exposes its highlighter as `highlighter` (see `getHighlighter`).
 *
 * @param {HighlightOptions} [options] - The options
 * @returns {Promise<import('unified').Plugin & { highlighter: import('./highlighter.mjs').SyntaxHighlighter }>}
 */
export async function load(options) {
  const highlighter = await createHighlighter(options);

  /**
   * Highlights the code blocks of a tree.
   */
  const highlight = () => tree => {
    groupCodeTabs(tree);

    visit(tree, 'element', (node, index, parent) => {
      const code = getCode(node);
      const language = code && getLanguage(code);

      if (language === undefined) {
        return;
      }

      const source = toString(code).replace(/\n$/, '');
      const lineCount = source.split('\n').length;
      const pre = highlighter.highlightToHast(source, language);

      Object.assign(pre.properties, parseMeta(code));
      pre.properties.className.push(`${LANGUAGE_PREFIX}${language}`);

      if (lineCount < 5) {
        pre.properties.className.push('no-line-numbers');
      }

      if (lineCount === 1) {
        pre.properties.className.push('no-footer');
      }

      parent.children[index] = pre;

      return SKIP;
    });
  };

  highlight.highlighter = highlighter;

  return highlight;
}
