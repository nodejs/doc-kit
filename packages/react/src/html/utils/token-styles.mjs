'use strict';

// Every highlighted token carries the light and dark color of its theme. A page
// repeats the same few pairs thousands of times. A token with more than a style,
// such as a transformer's class, is left as it is
const TOKEN_STYLE = /<span style="(color:[^"]*--shiki-dark[^"]*)">/g;

// `@node-core/rehype-shiki` switches tokens to their dark colors by matching
// the inline style, so the classed tokens need the same declarations
const DARK_DECLARATIONS =
  'color:var(--shiki-dark)!important;' +
  'background-color:var(--shiki-dark-bg)!important;' +
  'font-style:var(--shiki-dark-font-style)!important;' +
  'font-weight:var(--shiki-dark-font-weight)!important;' +
  'text-decoration:var(--shiki-dark-text-decoration)!important';

/**
 * Replaces the inline styles of highlighted tokens with classes, whose rules
 * precede the markup in a `<style>`. It stays in the body, which client-side
 * navigation replaces as a whole.
 *
 * @param {string} markup - A rendered page
 * @returns {string}
 */
export const classTokenStyles = markup => {
  const classes = new Map();

  const classed = markup.replace(TOKEN_STYLE, (_, style) => {
    if (!classes.has(style)) {
      classes.set(style, `tk${classes.size}`);
    }

    return `<span class="${classes.get(style)}">`;
  });

  if (!classes.size) {
    return classed;
  }

  const rules = [...classes].map(([style, name]) => `.${name}{${style}}`);
  const names = [...classes.values()].map(name => `.${name}`);

  // Ahead of the markup, so no token is painted before its rule is read
  return `<style>${rules.join('')}[data-theme=dark] span:is(${names}){${DARK_DECLARATIONS}}</style>${classed}`;
};
