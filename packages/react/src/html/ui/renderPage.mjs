import { h } from 'preact';
import { renderToStringAsync } from 'preact-render-to-string';

/**
 * Renders a page inside the layout.
 *
 * @param {Array<import('preact').ComponentType>} contents - Its content, or that of its parts
 * @param {Record<string, import('preact').ComponentType>} components - What they can render
 * @param {Record<string, unknown>} props - The props of the layout
 * @returns {Promise<string>}
 */
export default (contents, components, props) =>
  renderToStringAsync(
    h(
      components.Layout,
      props,
      ...contents.map(content => h(content, { components }))
    )
  );
