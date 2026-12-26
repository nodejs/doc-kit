'use strict';

import { typeAnnotationToMarkdown } from './mdast.mjs';
import { annotateTypes } from './utils.mjs';

/**
 * Remark plugin that turns any balanced `{...}` span in text into a
 * `typeAnnotation` node, whose value is a TypeScript type expression.
 *
 * It works on the parsed tree, whichever parser it comes from, and takes the
 * types from the source: `{Array<string>}` was read as text and HTML.
 *
 * It does nothing in MDX, where `{...}` is a real expression, handled by
 * remark-mdx instead.
 *
 * @this {import('unified').Processor}
 */
export default function remarkTypeAnnotations() {
  if (this.data('mdx')) {
    return undefined;
  }

  const data = this.data();

  (data.toMarkdownExtensions ??= []).push(typeAnnotationToMarkdown());

  return annotateTypes;
}
