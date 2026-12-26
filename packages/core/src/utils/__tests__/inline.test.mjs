import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseInline, renderAsHTML } from '../inline.mjs';

describe('parseInline', () => {
  it('drops the paragraph a line of prose is parsed into', async () => {
    const nodes = await parseInline('Some `code` here.');

    assert.deepEqual(
      nodes.map(node => node.type),
      ['text', 'inlineCode', 'text']
    );
  });

  it('replaces links with their text when asked', async () => {
    const markdown = 'Superseded by [DEP0111](#DEP0111).';

    const linked = await parseInline(markdown);
    const unlinked = await parseInline(markdown, true);

    assert.equal(linked[1].type, 'link');
    assert.deepEqual(
      unlinked.map(node => node.type),
      ['text', 'text', 'text']
    );
  });
});

describe('renderAsHTML', () => {
  it('renders nodes without whitespace between them', async () => {
    const nodes = await parseInline('Now returns `undefined`.');
    const html = renderAsHTML(nodes);

    assert.equal(html, 'Now returns <code>undefined</code>.');
  });

  it('drops raw HTML rather than passing it through', async () => {
    const nodes = await parseInline('A <b>bold</b> claim.');
    const html = renderAsHTML(nodes);

    assert.equal(html, 'A bold claim.');
  });
});
