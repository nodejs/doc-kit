'use strict';

// The plugin lists of a Markdown pipeline, one for each syntax tree
export const PLUGIN_LISTS = ['remarkPlugins', 'rehypePlugins', 'recmaPlugins'];

// Marks where a list of a generator's pipeline takes the configured plugins
export const CONFIGURED_PLUGINS = '...';

// Those of the `ast` pipeline: GFM, with the frontmatter already a comment
export const SATTERI_FEATURES = { gfm: true, frontmatter: false };
