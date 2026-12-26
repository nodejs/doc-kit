import { createRequire } from 'node:module';

import { GFM_FEATURES } from './constants.mjs';

// A Markdown parser written in Rust. It is required, as TypeScript would load
// its types on an import, and they clash with the MDX ones
export const { markdownToMdast } = createRequire(import.meta.url)('satteri');

/**
 * Remark plugin that parses Markdown documents with satteri, in place of
 * micromark. MDX is left to micromark, as are the syntax extensions of other
 * plugins, which satteri doesn't know.
 *
 * @this {import('unified').Processor}
 */
export default function remarkSatteri() {
  if (this.data('mdx')) {
    return;
  }

  /** @type {import('unified').Parser} */
  this.parser = source =>
    // @ts-expect-error: satteri's types are not loaded
    markdownToMdast(source, { features: GFM_FEATURES });
}
