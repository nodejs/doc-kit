'use strict';

// The plugin lists of a Markdown pipeline, one for each syntax tree
export const PLUGIN_LISTS = ['remarkPlugins', 'rehypePlugins', 'recmaPlugins'];

// Marks where a list of a generator's pipeline takes the configured plugins
export const CONFIGURED_PLUGINS = '...';

// The architectures satteri, a Rust parser, has binaries for. Node.js builds its
// docs on others too, where micromark parses instead
export const SATTERI_ARCHITECTURES = ['x64', 'arm64'];

// Those of the `ast` pipeline: GFM, with the frontmatter already a comment
export const SATTERI_FEATURES = { gfm: true, frontmatter: false };

// Escapes and entities that stand for a brace
export const ESCAPED_BRACE =
  /\\[{}]|&(?:#0*12[35]|#x0*7[bd]|[lr]cub|[lr]brace);/i;

// What a line within a block quote starts with
export const LINE_START = /\n[ \t>]+/g;

// A `{` that opens a type, as `syntax.mjs` defines it
export const TYPE_OPENING =
  /(?<!\$)\{[ \t\r\n]*[\w$([{<'"`\-&|\\\u0080-\uffff]/g;
