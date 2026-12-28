import { findAndReplace } from 'mdast-util-find-and-replace';
import { SKIP } from 'unist-util-visit';

import { DOC_MAN_BASE_URL } from '#generators/metadata/constants.mjs';
import { enforceArray } from '#utils/array.mjs';
import { QUERIES } from '#utils/queries/constants.mjs';
import { transformNodesToString } from '#utils/unist.mjs';

import { validateMetadata } from '../validation.mjs';
import { parseMetadataComment } from './yaml.mjs';

/**
 * Updates a Markdown link into a HTML link for API docs
 * @param {import('@types/mdast').Link} node A Markdown link node
 */
export const visitMarkdownLink = node => {
  node.url = node.url.replace(
    QUERIES.markdownUrl,
    (_, filename, hash = '') => `${filename}.html${hash}`
  );

  return [SKIP];
};

/**
 * Turns references to Unix manual pages (`open(2)`) into links
 * @param {import('@types/mdast').Root} tree The tree to find them in
 */
export const linkUnixManuals = tree =>
  findAndReplace(
    tree,
    [
      QUERIES.unixManualPage,
      (reference, command, section, letter) => ({
        type: 'link',
        title: null,
        url: `${DOC_MAN_BASE_URL}${section}/${command}.${section}${letter}.html`,
        children: [{ type: 'inlineCode', value: reference }],
      }),
    ],
    { ignore: ['link'] }
  );

/**
 * Updates a Markdown link or image reference into a plain link or image
 * using its matching definition
 * @param {import('@types/mdast').LinkReference | import('@types/mdast').ImageReference} node A link or image reference node
 * @param {Array<import('@types/mdast').Definition>} definitions The Definitions of the API Doc
 */
export const visitReference = (node, definitions) => {
  const definition = definitions.find(
    ({ identifier }) => identifier === node.identifier
  );

  if (!definition) {
    return;
  }

  node.type = node.type === 'imageReference' ? 'image' : 'link';
  node.url = definition.url;

  if (definition.title !== null && definition.title !== undefined) {
    node.title = definition.title;
  }
};

/**
 * Parses a Stability Index Entry and updates the current Metadata
 * @param {import('@types/mdast').Blockquote} node The blockquote node
 * @param {import('../types').MetadataEntry} metadata The metadata object to update
 */
export const visitStability = (node, metadata) => {
  // `node` is a `blockquote` node, and the first child will always be
  // a `paragraph` node, so we can safely access the children of the first child
  // which we use as the prefix and description of the Stability Index
  const stabilityPrefix = transformNodesToString(node.children[0].children);

  // Attempts to grab the Stability index and description from the prefix
  const matches = QUERIES.stabilityIndex.exec(stabilityPrefix);

  if (matches) {
    const [, index, description] = matches;

    // Updates the `data` property of the Stability Index node
    // so that the original node data can also be inferred
    node.data = {
      index,
      // We trim the description to a one liner
      description: description.replace(/\n/g, ' ').trim(),
    };

    // Adds the Stability Index metadata to the current Metadata entry
    if (metadata) {
      metadata.stability = node;
    }
  }

  return [SKIP];
};

/**
 * Helper function to parse YAML from a node
 * @param {import('@types/mdast').Html} node The comment
 * @param {Object} metadata The metadata object to update
 */
export const visitYAML = (node, metadata) => {
  // The frontmatter of an MDX page has no position
  const line = node.position?.start.line ?? 1;
  const meta = validateMetadata(
    parseMetadataComment(node.value),
    `metadata at ${metadata.path}:${line}`
  );

  for (const [key, value] of Object.entries(meta)) {
    if (Array.isArray(metadata[key])) {
      metadata[key].push(...enforceArray(value ?? []));
    } else {
      metadata[key] = value;
    }
  }
};
