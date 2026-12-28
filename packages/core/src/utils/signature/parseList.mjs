import { QUERIES } from '#utils/queries/constants.mjs';
import { isLooselyTypedList } from '#utils/queries/utils.mjs';
import { transformNodesToString } from '#utils/unist.mjs';

import {
  DEFAULT_EXPRESSION,
  LEADING_HYPHEN,
  NAME_EXPRESSION,
} from './constants.mjs';

/**
 * Extracts and removes a specific pattern from a text string while storing the result in a key of the `current` object.
 * @param {string} text
 * @param {RegExp} pattern
 * @param {string} key
 * @param {Object} current
 * @returns {string}
 */
const extractPattern = (text, pattern, key, current) => {
  const match = text.match(pattern)?.[1]?.trim().replace(/\.$/, '');

  if (!match) {
    return text;
  }

  current[key] = match;
  return text.replace(pattern, '');
};

/**
 * Parses an individual list item node to extract its properties
 *
 * @param {import('@types/mdast').ListItem} child
 * @returns {import('./types').ParameterList}
 */
export function parseListItem(child) {
  const current = {};

  const subList = child.children.find(isLooselyTypedList);

  // Extract and clean raw text from the node, excluding nested lists.
  // Type annotations serialize back to their `{Type}` source form.
  current.textRaw = transformNodesToString(
    child.children.filter(node => node !== subList)
  )
    .replace(QUERIES.whitespace, ' ')
    .replace(/<!--.*?-->/gs, '');

  let text = current.textRaw;

  // Identify return items or extract key properties (name, type, default) from the text
  const starter = text.match(QUERIES.typedListStarters);
  if (starter) {
    current.name =
      starter[1] === 'Returns' ? 'return' : starter[1].toLowerCase();
    text = text.slice(starter[0].length);
  } else {
    text = extractPattern(text, NAME_EXPRESSION, 'name', current);
  }

  // The type is the item's typeAnnotation node; it's only a type (and not
  // prose) when its serialized form sits at the head of the remaining text
  const annotation = child.children
    .find(node => node.type === 'paragraph')
    ?.children.find(node => node.type === 'typeAnnotation');

  if (annotation && text.startsWith(`{${annotation.value}}`)) {
    current.type = annotation.value;
    text = text.slice(annotation.value.length + 2).replace(/^\s+/, '');
  }

  text = extractPattern(text, DEFAULT_EXPRESSION, 'default', current);

  // Set the remaining text as the description, removing any leading hyphen
  current.desc = text.replace(LEADING_HYPHEN, '').trim() || undefined;

  // Parse nested lists (options) recursively if present
  if (subList) {
    current.options = subList.children.map(parseListItem);
  }

  return current;
}
