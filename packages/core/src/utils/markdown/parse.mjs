import { pathToFileURL } from 'node:url';

import { markdownToMdast, mdxToMdast } from 'satteri';

import { importFromURL } from '#utils/loaders.mjs';

/**
 * Creates a satteri plugin that swaps the parsed document for another tree.
 *
 * @param {import('unist').Parent} tree
 */
export const replaceTree = tree => ({
  name: 'replace-tree',
  /**
   * Replaces the root.
   */
  before: (root, context) => context.replaceNode(root, tree),
});

/**
 * Parses a document, unless `parser` is a module of its own.
 *
 * @param {string} source
 * @param {object} [options]
 * @param {boolean} [options.mdx] - Whether the document is MDX
 * @param {string} [options.path] - The path of its file
 * @param {object} [options.features] - More syntax to support
 * @param {Array<object>} [options.mdastPlugins]
 * @returns {import('mdast').Root | Promise<import('mdast').Root>}
 */
export const parseDocument = (
  source,
  { mdx = false, path, features, mdastPlugins } = {}
) => {
  const parse = mdx ? mdxToMdast : markdownToMdast;

  return parse(source, {
    // `ast` handles the frontmatter before parsing
    features: { gfm: true, ...features, frontmatter: false },
    mdastPlugins,
    fileURL: path && pathToFileURL(path),
  });
};

/**
 * Loads the configured parser. Each thread does, as functions can't be sent to
 * workers.
 *
 * @param {string | import('../configuration/types').ParserOptions} [parser] - The configured `parser`
 * @returns {Promise<import('../configuration/types').Parser>}
 */
export const loadParser = async (parser = {}) => {
  if (typeof parser === 'string') {
    const parse = await importFromURL(parser);

    if (typeof parse !== 'function') {
      throw new TypeError(
        `The Markdown parser ${parser} must default-export a function`
      );
    }

    return parse;
  }

  const { features, mdastPlugins = [] } = parser;
  const plugins = await Promise.all(
    mdastPlugins.map(url => importFromURL(url))
  );

  return (source, options) =>
    parseDocument(source, { ...options, features, mdastPlugins: plugins });
};
