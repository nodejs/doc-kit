import { generate, processChunk } from './generate.mjs';

/**
 * This generator parses Markdown API doc files into AST trees.
 * It parallelizes the parsing across worker threads for better performance.
 *
 * @type {import('./types').Generator}
 */
export default {
  name: 'ast',

  description: 'Parses Markdown API doc files into AST trees',

  hasParallelProcessor: true,

  markdown: {
    parser: '#utils/markdown/parse.mjs',
    remarkPlugins: [
      // Parses MDX, and sets up what every parser's tree is serialized with
      'remark-parse',
      'parser',
      '#plugins/type-annotations/remark.mjs',
      'remark-gfm',
      '...',
    ],
  },

  generate,
  processChunk,
};
