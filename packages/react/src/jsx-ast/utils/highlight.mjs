import { createHighlighter } from '@doc-kit/core/plugins/shiki/highlighter.mjs';
import { highlightType } from '@doc-kit/core/plugins/type-annotations/highlighter.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { memoize } from '@doc-kit/core/utils/misc.mjs';
import { hastToHtml } from 'satteri';

import { JSX_IMPORTS } from '../../html/constants.mjs';
import { CODE_META } from '../constants.mjs';
import { createJSXElement } from './ast.mjs';

// Loaded ahead of time, as trees are transformed synchronously
let highlighter;

/**
 * Loads the highlighter. Call it before building pages.
 */
export const loadHighlighter = async () => {
  highlighter = await createHighlighter(getConfig('jsx-ast').shiki);
};

// The same few hundred types appear thousands of times
const renderType = memoize(
  (owner, node) => hastToHtml(highlightType(node, owner)),
  ({ value, data }) => JSON.stringify([value, data])
);

/**
 * Highlights a type, as the HTML of an inline `<code>`.
 *
 * @param {import('mdast').Node} node - The `typeAnnotation`
 * @returns {string}
 */
export const typeToHtml = node => renderType(highlighter, node);

/**
 * Parses the metadata of a code block, such as `displayName="npm" active`.
 *
 * @param {string | null} [meta]
 * @returns {Record<string, string | boolean>}
 */
const parseMeta = meta =>
  Object.fromEntries(
    Array.from(
      (meta ?? '').matchAll(CODE_META),
      ([, name, quoted, value = true]) => [name, quoted ?? value]
    )
  );

/**
 * Creates a box of highlighted code.
 *
 * @param {string} code
 * @param {string} lang - Its language
 * @param {object} [options]
 * @param {Record<string, string | boolean>} [options.meta] - Its metadata
 * @param {Array<string>} [options.classNames] - More classes for the box
 * @returns {import('mdast').Node}
 */
export const createCodeBox = (code, lang, { meta, classNames = [] } = {}) => {
  const { properties, html } = highlighter.highlightBlock(code, lang, meta);
  const { class: className, ...props } = properties;

  return createJSXElement(JSX_IMPORTS.CodeBox.name, {
    inline: false,
    className: [className, ...classNames].join(' '),
    ...props,
    children: [
      createJSXElement('code', {
        inline: false,
        dangerouslySetInnerHTML: { __html: html },
      }),
    ],
  });
};

/**
 * Creates a box for a code block, or tabs for several.
 *
 * @param {Array<import('mdast').Code>} blocks - Adjacent ones
 * @returns {import('mdast').Node}
 */
export const createCodeBlock = blocks => {
  const metas = blocks.map(({ meta }) => parseMeta(meta));
  const languages = blocks.map(({ lang }) => lang ?? 'text');

  const boxes = blocks.map(({ value }, index) => {
    const lines = value.split('\n').length;

    return createCodeBox(value, languages[index], {
      meta: metas[index],
      classNames: [
        `language-${languages[index]}`,
        ...(lines < 5 ? ['no-line-numbers'] : []),
        ...(lines === 1 ? ['no-footer'] : []),
      ],
    });
  });

  if (boxes.length === 1) {
    return boxes[0];
  }

  return createJSXElement(JSX_IMPORTS.CodeTabs.name, {
    inline: false,
    languages: languages.join('|'),
    displayNames: metas
      .map(({ displayName = '' }) => String(displayName).replaceAll('|', ''))
      .join('|'),
    defaultTab: Math.max(
      metas.findLastIndex(({ active }) => active === 'true'),
      0
    ),
    children: boxes,
  });
};
