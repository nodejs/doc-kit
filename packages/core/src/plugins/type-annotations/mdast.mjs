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
     * @param {unknown} _
     * @param {import('mdast-util-to-markdown').State} state
     */
    typeAnnotation: ({ value }, _, state) => {
      // An unescaped `|` would end a table cell
      const text = state.stack.includes('tableCell')
        ? value.replaceAll('|', '\\|')
        : value;

      return `{${text}}`;
    },
  },
});
