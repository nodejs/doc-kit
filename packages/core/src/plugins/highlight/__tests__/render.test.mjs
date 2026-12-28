import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { toHtml } from 'hast-util-to-html';

import { renderCode } from '../render.mjs';

const colors = { fg: '#000', bg: '#fff' };

describe('renderCode', () => {
  it('renders an element for each line', () => {
    const tokens = [
      [{ content: 'a', offset: 0, htmlStyle: { color: 'red' } }],
      [],
      [{ content: 'b', offset: 3 }],
    ];

    assert.equal(
      toHtml(renderCode({ ...colors, tokens }, [])),
      '<pre class="highlights" style="background-color: #fff; color: #000" tabindex="0"><code>' +
        '<span class="line"><span style="color: red">a</span></span>\n' +
        '<span class="line"></span>\n' +
        '<span class="line"><span>b</span></span></code></pre>'
    );
  });

  it('links ranges within, and across, tokens', () => {
    const tokens = [
      [
        { content: 'vm', offset: 0 },
        { content: '.Module|x', offset: 2 },
      ],
    ];
    const links = [
      { start: 0, end: 9, href: '#module' },
      { start: 10, end: 11, href: '#x' },
    ];

    const [code] = renderCode({ ...colors, tokens }, links).children;

    assert.equal(
      toHtml(code.children),
      '<span class="line">' +
        '<a href="#module" class="type-link"><span>vm</span><span>.Module</span></a>' +
        '<span>|</span>' +
        '<a href="#x" class="type-link"><span>x</span></a></span>'
    );
  });
});
