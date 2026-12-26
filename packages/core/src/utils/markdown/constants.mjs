// The plugin lists of a Markdown pipeline, one for each syntax tree
export const PLUGIN_LISTS = ['remarkPlugins', 'rehypePlugins', 'recmaPlugins'];

// Marks where a list of a generator's pipeline takes the configured plugins
export const CONFIGURED_PLUGINS = '...';

// What satteri parses of a document: its frontmatter is already a comment
export const GFM_FEATURES = { gfm: true, frontmatter: false };

// What satteri parses of a line of text, such as a change's description
export const INLINE_FEATURES = { gfm: false, frontmatter: false };

// Imported by a name TypeScript doesn't follow, as satteri's types clash with
// the MDX ones
export const SATTERI_PACKAGE = 'satteri';
