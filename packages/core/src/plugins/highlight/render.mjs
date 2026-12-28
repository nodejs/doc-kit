import { h as createElement } from 'hastscript';

/**
 * A link in highlighted code, from one offset to another.
 *
 * @typedef {{ start: number, end: number, href: string }} CodeLink
 */

/**
 * Splits a token where links start and end.
 *
 * @param {import('@pierre/highlights').ThemedToken} token
 * @param {Array<CodeLink>} links
 */
const splitToken = (token, links) => {
  const { content, offset } = token;

  const cuts = links
    .flatMap(({ start, end }) => [start - offset, end - offset])
    .filter(cut => cut > 0 && cut < content.length);

  return [0, ...cuts].map((start, index) => ({
    ...token,
    content: content.slice(start, cuts[index]),
    offset: offset + start,
  }));
};

/**
 * Renders a line of tokens, with its links.
 *
 * @param {Array<import('@pierre/highlights').ThemedToken>} tokens
 * @param {Array<CodeLink>} links
 */
const renderLine = (tokens, links) => {
  const line = createElement('span', { class: 'line' });

  let current;
  let anchor;

  for (const token of tokens.flatMap(whole => splitToken(whole, links))) {
    const link = links.find(
      ({ start, end }) => token.offset >= start && token.offset < end
    );

    if (link && link !== current) {
      anchor = createElement('a', { href: link.href, class: 'type-link' });
      line.children.push(anchor);
    }

    current = link;
    (link ? anchor : line).children.push(
      createElement('span', { style: token.htmlStyle }, token.content)
    );
  }

  return line;
};

/**
 * Renders highlighted code as a `<pre>`, with an element for each line, which
 * line numbers need and the HTML of Highlights doesn't have.
 *
 * @param {import('@pierre/highlights').TokensResult} result - The tokens, and the colors around them
 * @param {Array<CodeLink>} links - The links in the code: sorted, disjoint ranges
 * @returns {import('hast').Element}
 */
export const renderCode = ({ tokens, fg, bg }, links) => {
  const lines = tokens.flatMap((line, index) => [
    ...(index > 0 ? ['\n'] : []),
    renderLine(line, links),
  ]);

  const properties = {
    class: 'highlights',
    style: { 'background-color': bg, color: fg },
    tabindex: '0',
  };

  return createElement('pre', properties, [createElement('code', lines)]);
};
