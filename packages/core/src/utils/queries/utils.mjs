import { transformNodesToString } from '#utils/unist.mjs';

import { QUERIES, VALID_JAVASCRIPT_PROPERTY } from './constants.mjs';

/**
 * @param {import('@types/mdast').Blockquote} blockquote
 * @returns {boolean}
 */
export const isStabilityNode = ({ type, children }) =>
  type === 'blockquote' &&
  QUERIES.stabilityIndex.test(transformNodesToString(children));

/**
 * @param {import('@types/mdast').Html} html
 * @returns {boolean}
 */
export const isYamlNode = ({ type, value }) =>
  type === 'html' && QUERIES.yamlInnerContent.test(value);

/**
 * @param {import('@types/mdast').Link} link
 * @returns {boolean}
 */
export const isMarkdownUrl = ({ type, url }) =>
  type === 'link' && QUERIES.markdownUrl.test(url);

/**
 * @param {import('@types/mdast').Heading} heading
 * @returns {boolean}
 */
export const isHeading = ({ type, depth }) =>
  type === 'heading' && depth >= 1 && depth <= 5;

/**
 * @param {import('@types/mdast').LinkReference | import('@types/mdast').ImageReference} reference
 * @returns {boolean}
 */
export const isReference = ({ type, identifier }) =>
  (type === 'linkReference' || type === 'imageReference') &&
  Boolean(identifier);

/**
 * Inspects the first phrasing node of a paragraph and returns how confidently
 * it looks like the start of a typed parameter.
 *
 * @param {import('@types/mdast').PhrasingContent | undefined} firstNode
 * @returns {0 | 1 | 2} confidence
 *
 * 0: Not a typed parameter
 * 1: Loosely typed (inlineCode + valid property name)
 * 2: Strongly typed (typed list starter or direct type annotation)
 */
const getTypedConfidence = firstNode => {
  if (!firstNode) {
    return 0;
  }

  const value = firstNode?.value?.trimStart();

  // Typed list starters (strong signal)
  if (value && QUERIES.typedListStarters.test(value)) {
    return 2;
  }

  // Direct type annotation: {Type}
  if (firstNode.type === 'typeAnnotation') {
    return 2;
  }

  // inlineCode + space (weaker signal)
  if (
    firstNode.type === 'inlineCode' &&
    value &&
    VALID_JAVASCRIPT_PROPERTY.test(value)
  ) {
    return 1;
  }

  return 0;
};

/**
 * Checks whether a single list item looks like a typed parameter — i.e. it
 * starts with a property name (`inlineCode`), a Returns/Extends/Type prefix,
 * or a direct type annotation.
 *
 * @param {import('@types/mdast').ListItem} item
 * @returns {boolean}
 */
export const isTypedListItem = item =>
  Boolean(getTypedConfidence(item?.children?.[0]?.children?.[0]));

/**
 * @param {import('@types/mdast').List} list
 * @returns {0 | 1 | 2} confidence
 *
 * 0: This is not a typed list
 * 1: This is a loosely typed list
 * 2: This is a strongly typed list
 */
const getListConfidence = list => {
  if (list?.type !== 'list') {
    return 0;
  }

  return getTypedConfidence(list.children?.[0]?.children?.[0]?.children?.[0]);
};

/**
 * @param {import('@types/mdast').List} list
 * @returns {boolean}
 */
export const isLooselyTypedList = list => Boolean(getListConfidence(list));

/**
 * @param {import('@types/mdast').List} list
 * @returns {boolean}
 */
export const isStronglyTypedList = list => {
  const confidence = getListConfidence(list);

  if (confidence === 1) {
    // This is a loosely typed list, but we can still check if it is strongly typed.
    const [, secondNode, thirdNode] =
      list.children?.[0]?.children?.[0]?.children ?? [];

    return (
      secondNode?.value?.trim() === '' && thirdNode?.type === 'typeAnnotation'
    );
  }

  return Boolean(confidence);
};

/**
 * Splits a typed list's items into the leading typed ones and the rest:
 * prose bullets that happen to share the list in the source markdown.
 *
 * @param {import('@types/mdast').List} list
 * @returns {{ typed: Array<import('@types/mdast').ListItem>, rest: Array<import('@types/mdast').ListItem> }}
 */
export const splitTypedItems = ({ children }) => {
  const end = children.findIndex(item => !isTypedListItem(item));

  return end === -1
    ? { typed: children, rest: [] }
    : { typed: children.slice(0, end), rest: children.slice(end) };
};
