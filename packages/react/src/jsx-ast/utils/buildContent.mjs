import { enforceArray } from '@doc-kit/core/utils/array.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import {
  GITHUB_BLOB_URL,
  populate,
} from '@doc-kit/core/utils/configuration/templates.mjs';
import { parseInline } from '@doc-kit/core/utils/inline.mjs';
import { getProcessor } from '@doc-kit/core/utils/markdown/processor.mjs';
import { annotateOverloads } from '@doc-kit/core/utils/overloads.mjs';
import { splitTypedItems, UNIST } from '@doc-kit/core/utils/queries/index.mjs';
import { removeStabilityPrefix } from '@doc-kit/core/utils/stability.mjs';
import { transformNodesToString } from '@doc-kit/core/utils/unist.mjs';
import { h as createElement } from 'hastscript';
import { slice } from 'mdast-util-slice-markdown';
import { u as createTree } from 'unist-builder';
import { SKIP, visit } from 'unist-util-visit';

import { JSX_IMPORTS } from '../../html/constants.mjs';
import {
  STABILITY_LEVELS,
  LIFECYCLE_LABELS,
  INTERNATIONALIZABLE,
  DEPRECATION_TYPE_PATTERNS,
  ALERT_LEVELS,
  TYPES_WITH_METHOD_SIGNATURES,
  TYPE_PREFIX_LENGTH,
  WORDS_PER_MINUTE,
  CJK_CHARACTERS,
} from '../constants.mjs';
import { createJSXElement } from './ast.mjs';
import { extractHeadings, extractTextContent } from './buildBarProps.mjs';
import { getFullName } from './hast.mjs';
import { renderAsJSX } from './render.mjs';
import {
  insertSignatureCodeBlock,
  createSignatureTable,
} from './signature.mjs';

const wordSegmenter = new Intl.Segmenter('en', { granularity: 'word' });

/**
 * Estimates the reading time of a page's text, as display text.
 *
 * @param {string} text
 * @returns {string}
 */
const readingTime = text => {
  let words = 0;

  for (const { segment, isWordLike } of wordSegmenter.segment(text)) {
    if (isWordLike) {
      words += segment.match(CJK_CHARACTERS)?.length || 1;
    }
  }

  return `${Math.ceil(words / WORDS_PER_MINUTE)} min read`;
};

/**
 * Creates the entry of an explicit change, whose Markdown description is
 * rendered as JSX.
 * @param {import('@doc-kit/core/generators/metadata/types').ChangeEntry} change
 */
const createChangeEntry = async change => {
  const url = change['pr-url'];
  const nodes = await parseInline(change.description, Boolean(url));

  return {
    versions: enforceArray(change.version),
    // The plain text backs the change's `aria-label` and React key
    label: transformNodesToString(nodes).trim(),
    // `content` takes a ReactNode, so inline code, emphasis and links are
    // displayed as markup instead of as their markdown source
    content: renderAsJSX(nodes),
    url,
  };
};

/**
 * Processes lifecycle and change history data into a sorted array of change entries.
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} entry - The metadata entry
 */
export const gatherChangeEntries = async entry => {
  // Lifecycle changes (e.g., added, deprecated)
  const lifecycleChanges = Object.entries(LIFECYCLE_LABELS)
    .filter(([field]) => entry[field])
    .map(([field, label]) => ({
      versions: enforceArray(entry[field]),
      label: `${label}: ${enforceArray(entry[field]).join(', ')}`,
    }));

  const explicitChanges = await Promise.all(
    (entry.changes || []).map(createChangeEntry)
  );

  return [...lifecycleChanges, ...explicitChanges];
};

/**
 * Creates a JSX ChangeHistory element or returns null if no changes.
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} entry - The metadata entry
 */
export const createChangeElement = async entry => {
  const changes = await gatherChangeEntries(entry);

  if (!changes.length) {
    return null;
  }

  return createJSXElement(JSX_IMPORTS.ChangeHistory.name, {
    changes,
    className: 'change-history',
  });
};

/**
 * Creates a span element with a link to the source code, or null if no source.
 * @param {string|undefined} sourceLink - The source link path
 */
export const createSourceLink = sourceLink => {
  const config = getConfig('jsx-ast');

  return sourceLink && config.repository
    ? createElement('span', [
        INTERNATIONALIZABLE.sourceCode,
        createElement(
          'a',
          {
            href: `${populate(GITHUB_BLOB_URL, config)}${sourceLink}`,
            target: '_blank',
            rel: 'noopener noreferrer',
          },
          [
            sourceLink,
            createJSXElement(JSX_IMPORTS.ArrowUpRightIcon.name, {
              inline: true,
              className: 'arrow',
            }),
          ]
        ),
      ])
    : null;
};

/**
 * Extracts heading content text with fallback and formats it.
 * @param {import('mdast').Node} content - The content node to extract text from
 */
export const extractHeadingContent = content => {
  const { text, type } = content.data;

  if (!text) {
    return content.children;
  }

  // Try to get full name; fallback slices text after first colon
  const fullName = getFullName(content.data, false);

  if (fullName) {
    return type === 'ctor' ? `${fullName} Constructor` : fullName;
  }

  return content.children;
};

/**
 * Creates a heading wrapper element with anchors, icons, and optional change history.
 * @param {import('@doc-kit/core/generators/metadata/types').HeadingNode} content - The content node to extract text from
 * @param {import('unist').Node|null} changeElement - The change history element, if available
 */
export const createHeadingElement = (content, changeElement) => {
  // If the heading is empty, we don't render it
  if (!content.children || content.children.length === 0) {
    return { type: 'text', value: '' };
  }

  const { type, slug } = content.data;

  let headingContent = extractHeadingContent(content);

  // Build heading with anchor link
  const headingWrapper = createElement('div', { className: ['heading'] }, [
    createElement(
      `h${content.depth}`,
      { id: slug },
      createElement(
        'a',
        { href: `#${slug}`, className: ['anchor'] },
        headingContent
      )
    ),
  ]);

  // Prepend type icon if not 'misc' and type exists
  if (type && type !== 'misc') {
    headingWrapper.children.unshift(
      createJSXElement(JSX_IMPORTS.DataTag.name, { kind: type, size: 'sm' })
    );
  }

  // Append change history if available
  if (changeElement) {
    headingWrapper.children.push(changeElement);
  }

  return headingWrapper;
};

/**
 * Converts a stability note node to an AlertBox JSX element
 * @param {import('@doc-kit/core/generators/metadata/types').StabilityNode} node - The stability node to transform
 * @param {number} index - The index of the node in its parent's children array
 * @param {import('unist').Parent} parent - The parent node containing the stability node
 */
export const transformStabilityNode = (node, index, parent) => {
  const stabilityLevel = parseInt(node.data.index, 10);

  // The box holds the first paragraph, and any further blocks go below it
  const [first, ...blocks] = removeStabilityPrefix(node)?.children ?? [];

  parent.children.splice(
    index,
    1,
    createJSXElement(JSX_IMPORTS.AlertBox.name, {
      children: first?.children ?? [],
      level: STABILITY_LEVELS[stabilityLevel],
      title: `Stability: ${node.data.index}`,
    }),
    ...blocks
  );

  return [SKIP, index + 1];
};

/**
 * Maps deprecation type text to AlertBox level
 *
 * @param {string} typeText - The deprecation type text
 * @returns {string} The corresponding AlertBox level
 */
const getLevelFromDeprecationType = typeText => {
  const match = DEPRECATION_TYPE_PATTERNS.find(p => p.pattern.test(typeText));

  return match ? match.level : ALERT_LEVELS.DANGER;
};

/**
 * Transforms a heading node by injecting metadata, source links, and signatures.
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} entry - The API metadata entry
 * @param {import('unist').Node | null} changeElement - The entry's change history, if any
 * @param {import('@doc-kit/core/generators/metadata/types').HeadingNode} node - The heading node to transform
 * @param {number} index - The index of the node in its parent's children array
 * @param {import('unist').Parent} parent - The parent node containing the heading
 */
export const transformHeadingNode = (
  entry,
  changeElement,
  node,
  index,
  parent
) => {
  // Replace heading node with our enhanced heading element
  parent.children[index] = createHeadingElement(node, changeElement);

  // Chunk pages promote their headings, so match on the original depth
  const depth = node.depth + (entry.chunk?.depth ?? 1) - 1;

  if ((entry.chunk?.api ?? entry.api) === 'deprecations' && depth === 3) {
    // On the 'deprecations.md' page, "Type: <XYZ>" turns into an AlertBox
    // Extract the nodes representing the type text
    const { node } = slice(
      parent.children[index + 1],
      TYPE_PREFIX_LENGTH,
      undefined,
      { textHandling: { boundaries: 'preserve' } }
    );

    // Then retrieve its children to be the AlertBox content
    const { children: sliced } = node;

    parent.children[index + 1] = createJSXElement(JSX_IMPORTS.AlertBox.name, {
      children: sliced,
      // we assume sliced[0] is a text node here that contains the type text
      level: getLevelFromDeprecationType(sliced[0].value),
      title: 'Type',
    });
  }

  // Add source link element if available, right after heading
  const sourceLink = createSourceLink(entry.source_link);

  if (sourceLink) {
    parent.children.splice(index + 1, 0, sourceLink);
  }

  // If the heading type supports method signatures, insert signature block
  if (TYPES_WITH_METHOD_SIGNATURES.includes(node.data.type)) {
    insertSignatureCodeBlock(parent, node, index + 1);
  }

  return [SKIP];
};

/**
 * Processes a single API documentation entry's content
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} entry - The API metadata entry to process
 */
export const processEntry = async entry => {
  const changeElement = await createChangeElement(entry);

  // Visit and transform stability nodes
  visit(entry.content, UNIST.isStabilityNode, transformStabilityNode);

  // Visit and transform headings with metadata and links
  visit(entry.content, UNIST.isHeading, (...args) =>
    transformHeadingNode(entry, changeElement, ...args)
  );

  // Transform typed lists into property tables. Skipped for MDX pages, whose
  // lists are authored prose rather than API type signatures.
  if (!entry.mdx) {
    visit(entry.content, UNIST.isStronglyTypedList, (node, idx, parent) => {
      // A typed list may contain trailing non-parameter items (e.g. prose
      // bullets that happen to share the same loose list in the source
      // markdown). Split those off so they render as regular content instead
      // of being silently swallowed by the signature table.
      const { typed, rest } = splitTypedItems(node);

      if (rest.length === 0) {
        parent.children[idx] = createSignatureTable(node);
        return;
      }

      const replacements = [];
      if (typed.length > 0) {
        replacements.push(createSignatureTable({ ...node, children: typed }));
      }
      replacements.push({ ...node, children: rest });

      parent.children.splice(idx, 1, ...replacements);
    });
  }

  return entry.content;
};

/**
 * Builds a page's content: every entry processed and wrapped in one JSX
 * fragment, plus the table of contents and reading time the layout needs.
 *
 * The layout itself (`<Layout>`) is not part of the content. The `html`
 * generator wraps each page in it, which lets a page be assembled from other
 * pages' content, such as Node.js's `all.html`, without building those pages a
 * second time.
 *
 * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} entries - API documentation metadata entries
 */
export const createDocumentContent = async entries => {
  // Collapse overloaded function headings into one stable ToC entry, tagging the
  // underlying headings with compact anchors / overload flags read just below.
  annotateOverloads(entries);

  const { showReadingTime } = getConfig('jsx-ast');

  // Read before the entries are processed, which changes their content
  const page = {
    headings: extractHeadings(entries),
    readingTime: showReadingTime
      ? readingTime(extractTextContent(entries))
      : undefined,
  };

  const children = await Promise.all(entries.map(processEntry));
  const fragment = createJSXElement(null, { inline: false, children });

  return { ...page, root: createTree('root', [fragment]) };
};

/**
 * @typedef {Object} PageContent
 * @property {import('@doc-kit/core/generators/metadata/types').MetadataEntry} data - The page's head entry
 * @property {Array<ReturnType<typeof extractHeadings>[number]>} headings - The table of contents
 * @property {string | undefined} readingTime - Set when `showReadingTime` is on
 * @property {import('estree-jsx').JSXFragment} content - The processed entries, as one JSX fragment
 *
 * Transforms API metadata entries into a page's JSX content
 * @param {Array<import('@doc-kit/core/generators/metadata/types').MetadataEntry>} metadataEntries - API documentation metadata entries
 * @param {import('@doc-kit/core/generators/metadata/types').MetadataEntry} head - Main API metadata entry with version information
 * @returns {Promise<PageContent>}
 */
const buildContent = async (metadataEntries, head) => {
  const { headings, readingTime, root } =
    await createDocumentContent(metadataEntries);

  // Run remark processor to transform AST (parse markdown, plugins, etc.)
  const ast = await getProcessor('jsx-ast').run(root);

  // The fragment is the expression in the Program's first body node
  return { data: head, headings, readingTime, content: ast.body[0].expression };
};

export default buildContent;
