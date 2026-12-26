import { basename, sep } from 'node:path/posix';

import GitHubSlugger, { slug } from 'github-slugger';
import { u as createTree } from 'unist-builder';
import { remove } from 'unist-util-remove';
import { select, selectAll } from 'unist-util-select';
import { visit } from 'unist-util-visit';

import {
  DEPRECATION_HEADING_REGEX,
  IGNORE_STABILITY_STEMS,
} from '#generators/metadata/constants.mjs';
import {
  isHeading,
  isLinkReference,
  isMarkdownUrl,
  isStabilityNode,
  isYamlNode,
} from '#utils/queries/utils.mjs';
import { relative } from '#utils/url.mjs';

import { resolveTypeAnnotations } from './resolveTypes.mjs';
import { transformNodeToHeading } from './transformers.mjs';
import {
  linkUnixManuals,
  visitLinkReference,
  visitMarkdownLink,
  visitStability,
  visitYAML,
} from './visitors.mjs';

/**
 * This generator generates a flattened list of metadata entries from a API doc
 *
 * @param {{ tree: import('mdast').Root, mdx?: boolean } & import('../types').MetadataEntry} input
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
  const nodeSlugger = new GitHubSlugger();

  // Slug the API (We use a non-class slugger, since we are fairly certain that `path` is unique)
  const api = slug(path.slice(1).replaceAll(sep, '-'));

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

  // Handles Markdown link and image references and updates them to be plain ones
  visit(tree, isLinkReference, node =>
    visitLinkReference(node, markdownDefinitions)
  );

  // Removes all the original definitions from the tree as they are not needed anymore
  remove(tree, 'definition');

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
  visit(tree, isMarkdownUrl, node => visitMarkdownLink(node));

  // A section starts at each heading of the document itself, or in a JSX element
  // of it, not at those in a block quote or list item
  const sections = tree.children.flatMap((node, index) => {
    const heading =
      node.type === 'mdxJsxFlowElement' ? select('heading', node) : node;

    return heading && isHeading(heading) ? [{ index, heading }] : [];
  });

  // If the document has no headings but it has content, we add a fake heading to the top, it will not be rendered
  if (sections.length === 0 && tree.children.length > 0) {
    const heading = createTree('heading', { depth: 1 }, []);

    tree.children.unshift(heading);
    sections.push({ index: 0, heading });
  }

  visit(tree, isHeading, heading => {
    heading.data = transformNodeToHeading(heading);
  });

  // On "About this Documentation", we define the stability indices, and thus
  // we don't need to check it for stability references
  const ignoreStability = IGNORE_STABILITY_STEMS.includes(api);

  // Process each heading and create metadata entries
  for (const [section, { index, heading }] of sections.entries()) {
    // Initialize the metadata
    const metadata = /** @type {import('../types').MetadataEntry} */ ({
      api,
      path,
      mdx,
      basename: basename(path),
      heading,
    });

    // Create subtree for this section. If it's the first entry, we start from the
    // beginning of the tree to ensure top-level nodes (like YAML) are captured.
    const startIndex = section === 0 ? 0 : index;
    const subTree = createTree(
      'root',
      tree.children.slice(startIndex, sections[section + 1]?.index)
    );

    visit(subTree, isStabilityNode, node =>
      visitStability(node, ignoreStability ? undefined : metadata)
    );

    // Process YAML nodes directly - merge all YAML data
    visit(subTree, isYamlNode, node => visitYAML(node, metadata));

    // Every heading has an anchor, also those that don't start a section
    visit(subTree, isHeading, node => {
      // YAML parses an anchor such as `404` as a number
      const anchor = node === heading ? metadata.anchor?.toString() : undefined;

      node.data.slug = anchor ?? getHeadingSlug(node.data.text);
    });

    // If YAML data contains a 'type', use it to override heading type
    if (metadata.type) {
      metadata.heading.data.type = metadata.type;
    }

    // Process Unix manual references
    linkUnixManuals(subTree);

    // Remove processed YAML nodes from the content
    remove(subTree, [isYamlNode]);

    // The remark plugins already ran on the whole document, in `ast`
    metadata.content = subTree;

    // Add to collection
    metadataCollection.push(metadata);
  }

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
