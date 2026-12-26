'use strict';

import { visit } from 'unist-util-visit';

import { typeAnnotationToMarkdown } from './mdast.mjs';
import { findType, hasSourceBraces, isURL, splitAtType } from './utils.mjs';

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

  return (tree, file) => {
    const source = String(file);

    visit(tree, 'text', (text, index, parent) => {
      const canHoldTypes =
        text.value.includes('{') &&
        hasSourceBraces(text, source) &&
        !isURL(parent, source);

      const nodes = parent.children.slice(index);
      const type = canHoldTypes ? findType(nodes, source) : undefined;

      if (!type) {
        return undefined;
      }

      const parts = splitAtType(text, nodes[type.last], type, source);

      parent.children.splice(index, type.last + 1, ...parts);

      // On to the text after the type, which may have more
      return (
        index + parts.findIndex(part => part.type === 'typeAnnotation') + 1
      );
    });
  };
}
