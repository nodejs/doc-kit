'use strict';

/**
 * Creates the mdast-util-to-markdown extension that serializes
 * `typeAnnotation` nodes back to their `{...}` source form.
 *
 * @returns {import('mdast-util-to-markdown').Options}
 */
export const typeAnnotationToMarkdown = () => ({
  handlers: {
    /**
     * @param {{ value: string }} node
     */
    typeAnnotation: node => `{${node.value}}`,
  },
});
