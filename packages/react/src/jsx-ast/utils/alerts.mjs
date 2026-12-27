import { JSX_IMPORTS } from '../../html/constants.mjs';
import { ALERT_MARKER, GITHUB_ALERT_TYPES } from '../constants.mjs';
import { createJSXElement } from './ast.mjs';

/**
 * Converts a marker keyword into a human-readable title (e.g. `NOTE` -> `Note`).
 * @param {string} type - The uppercase alert keyword
 */
const toTitle = type => type[0] + type.slice(1).toLowerCase();

/**
 * Creates the AlertBox of a blockquote that is a GitHub-style alert.
 *
 * @example
 * > [!NOTE]
 * > Highlights information that users should take into account.
 *
 * @see https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#alerts
 *
 * @param {import('mdast').Blockquote} node
 * @returns {import('unist').Node | undefined}
 */
export const createAlert = node => {
  // The marker must be the leading text of the blockquote's first paragraph
  const [paragraph, ...blocks] = node.children;
  const [text, ...rest] = paragraph?.children ?? [];

  const match =
    paragraph?.type === 'paragraph' &&
    text?.type === 'text' &&
    text.value.match(ALERT_MARKER);

  if (!match) {
    return undefined;
  }

  // Strip the marker (and its trailing line break) from the leading text,
  // dropping the now-empty text node — and its paragraph — if nothing remains.
  const value = text.value.slice(match[0].length);
  const children = value === '' ? rest : [{ ...text, value }, ...rest];

  return createJSXElement(JSX_IMPORTS.AlertBox.name, {
    inline: false,
    children:
      children.length > 0 ? [{ ...paragraph, children }, ...blocks] : blocks,
    level: GITHUB_ALERT_TYPES[match[1]],
    title: toTitle(match[1]),
  });
};
