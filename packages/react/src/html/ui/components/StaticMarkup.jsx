import { Fragment, h } from 'preact';

/**
 * Renders HTML as it is, without an element around it. `tpl` is how Preact's
 * precompiled JSX passes static HTML to `preact-render-to-string`.
 *
 * @param {{ html: string }} props
 */
export default ({ html }) => h(Fragment, { tpl: [html] });
