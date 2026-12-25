'use strict';

import { basename, sep } from 'node:path/posix';

import { slug } from 'github-slugger';
import { u as createTree } from 'unist-builder';
import { findAfter } from 'unist-util-find-after';
import { remove } from 'unist-util-remove';
import { selectAll } from 'unist-util-select';
import { SKIP, visit } from 'unist-util-visit';

import {
  DEPRECATION_HEADING_REGEX,
  IGNORE_STABILITY_STEMS,
} from '#generators/metadata/constants.mjs';
import { UNIST } from '#utils/queries/index.mjs';
import { relative } from '#utils/url.mjs';

import { resolveTypeAnnotations } from './resolveTypes.mjs';
import createNodeSlugger from './slugger.mjs';
import { transformNodeToHeading } from './transformers.mjs';
import {
  visitImageReference,
  visitLinkReference,
  visitMarkdownLink,
  visitStability,
  visitTextWithUnixManualNode,
  visitYAML,
} from './visitors.mjs';

/**
 * This generator generates a flattened list of metadata entries from a API doc
 *
 * @param {{ tree: import('mdast.Root'), mdx?: boolean } & import('../types').MetadataEntry} input
 * @param {Record<string, string>} typeMap
 * @returns {Array<import('../types').MetadataEntry>}
 */
export const parseApiDoc = ({ path, tree, mdx = false }, typeMap) => {
  /**
   * Collection of metadata entries for the file
   * @type {Array<import('../types').MetadataEntry>}
   */
  const metadataCollection = [];

  // Creates a new Slugger instance for the current API doc file
  const nodeSlugger = createNodeSlugger();

  // Slug the API (We use a non-class slugger, since we are fairly certain that `path` is unique)
  const api = slug(path.slice(1).replace(sep, '-'));

  /**
   * Creates a stable slug for a heading in the current API document.
   * @param {string} text Heading text to slug.
   * @returns {string} The generated heading slug.
   */
  const getHeadingSlug = text => {
    const deprecationHeading = DEPRECATION_HEADING_REGEX.exec(text);

    return deprecationHeading ? deprecationHeading[1] : nodeSlugger.slug(text);
  };

  // Get all Markdown Footnote definitions from the tree
  const markdownDefinitions = selectAll('definition', tree);

  // Get all Markdown Heading entries from the tree
  const headingNodes = selectAll('heading', tree);

  // Handles Markdown link references and updates them to be plain links
  visit(tree, UNIST.isLinkReference, node =>
    visitLinkReference(node, markdownDefinitions)
  );

  // Handles Markdown image references and updates them to be plain images
  visit(tree, UNIST.isImageReference, node =>
    visitImageReference(node, markdownDefinitions)
  );

  // Removes all the original definitions from the tree as they are not needed anymore
  remove(tree, markdownDefinitions);

  // Make all the typeMap links relative to us
  const relativeTypeMap = Object.fromEntries(
    Object.entries(typeMap).map(([type, url]) => [type, relative(url, path)])
  );

  // Resolve every type annotation in the file at once (one TypeScript parse
  // per file). MDX trees never contain `typeAnnotation` nodes — there,
  // `{...}` is a real expression — so this is skipped.
  if (!mdx) {
    resolveTypeAnnotations(tree, relativeTypeMap, path);
  }

  // Handles the normalisation URLs that reference to API doc files with .md extension
  visit(tree, UNIST.isMarkdownUrl, node => visitMarkdownLink(node));

  // If the document has no headings but it has content, we add a fake heading to the top, it will not be rendered
  if (headingNodes.length === 0 && tree.children.length > 0) {
    tree.children.unshift(createTree('heading', { depth: 1 }, []));
  }

  // On "About this Documentation", we define the stability indices, and thus
  // we don't need to check it for stability references
  const ignoreStability = IGNORE_STABILITY_STEMS.includes(api);

  // Process each heading and create metadata entries
  visit(tree, UNIST.isHeading, (headingNode, index) => {
    // Initialize heading
    headingNode.data = transformNodeToHeading(headingNode);
    // Initialize the metadata
    const metadata = /** @type {import('../types').MetadataEntry} */ ({
      api,
      path,
      mdx,
      basename: basename(path),
      heading: headingNode,
    });

    // Generate slug and update heading data
    metadata.heading.data.slug = getHeadingSlug(metadata.heading.data.text);

    // Find the next heading to determine section boundaries
    const nextHeadingNode =
      findAfter(tree, index, UNIST.isHeading) ?? headingNode;

    const stop =
      headingNode === nextHeadingNode
        ? tree.children.length
        : tree.children.indexOf(nextHeadingNode);

    // Create subtree for this section. If it's the first entry, we start from the
    // beginning of the tree to ensure top-level nodes (like YAML) are captured.
    const startIndex = metadataCollection.length === 0 ? 0 : index;
    const subTree = createTree('root', tree.children.slice(startIndex, stop));

    visit(subTree, UNIST.isStabilityNode, node =>
      visitStability(node, ignoreStability ? undefined : metadata)
    );

    // Process YAML nodes directly - merge all YAML data
    visit(subTree, UNIST.isYamlNode, node => visitYAML(node, metadata));

    // If YAML data contains a 'type', use it to override heading type
    if (metadata.type) {
      metadata.heading.data.type = metadata.type;
    }

    // Process Unix manual references
    visit(subTree, UNIST.isTextWithUnixManual, (node, _, parent) =>
      visitTextWithUnixManualNode(node, parent)
    );

    // Remove processed YAML nodes from the content
    remove(subTree, [UNIST.isYamlNode]);

    // The remark plugins already ran on the whole document, in `ast`
    metadata.content = subTree;

    // Add to collection
    metadataCollection.push(metadata);

    return SKIP;
  });

  // Nothing after this reads a node's `position` (resolveTypes' warning
  // already ran): dropping it saves memory, and copying it to and from the
  // worker threads. An entry's heading and stability are nodes of its content
  for (const { content } of metadataCollection) {
    visit(content, node => {
      delete node.position;
    });
  }

  return metadataCollection;
};
