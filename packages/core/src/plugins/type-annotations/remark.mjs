import { typeAnnotationToMarkdown } from './mdast.mjs';
import { parseWithTypes } from './utils.mjs';

/**
 * Remark plugin that turns any balanced `{...}` span in text into a
 * `typeAnnotation` node, whose value is a TypeScript type expression.
 *
 * It does nothing in MDX, where `{...}` is a real expression, handled by
 * remark-mdx instead.
 *
 * @this {import('unified').Processor}
 */
export default function remarkTypeAnnotations() {
  if (this.data('mdx')) {
    return;
  }

  const data = this.data();
  const parseDocument = this.parser;

  // Types are taken out of the source before the parser can read them
  /** @type {import('unified').Parser} */
  this.parser = (document, file) =>
    parseWithTypes(document, source => parseDocument(source, file));

  (data.toMarkdownExtensions ??= []).push(typeAnnotationToMarkdown());
}
