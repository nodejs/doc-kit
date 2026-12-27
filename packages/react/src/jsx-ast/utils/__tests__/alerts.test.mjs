import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { u } from 'unist-builder';

import { createAlert } from '../alerts.mjs';

/**
 * Builds a blockquote whose first paragraph leads with `markerLine`, as
 * `> [!NOTE]\n> body` is parsed.
 */
const makeQuote = (markerLine, body = 'Body text.') =>
  u('blockquote', [u('paragraph', [u('text', `${markerLine}\n${body}`)])]);

const getAttr = (node, name) =>
  node.attributes.find(attr => attr.name === name)?.value;

describe('createAlert', () => {
  for (const [marker, level, title] of [
    ['[!NOTE]', 'neutral', 'Note'],
    ['[!TIP]', 'success', 'Tip'],
    ['[!IMPORTANT]', 'info', 'Important'],
    ['[!WARNING]', 'warning', 'Warning'],
    ['[!CAUTION]', 'danger', 'Caution'],
  ]) {
    it(`maps ${marker} to an AlertBox (${level})`, () => {
      const alert = createAlert(makeQuote(marker));

      assert.equal(alert.type, 'mdxJsxFlowElement');
      assert.equal(alert.name, 'AlertBox');
      assert.equal(getAttr(alert, 'level'), level);
      assert.equal(getAttr(alert, 'title'), title);
    });
  }

  it('strips the marker but keeps the alert body', () => {
    const alert = createAlert(makeQuote('[!NOTE]', 'Highlights information.'));

    const text = alert.children[0].children[0];

    assert.equal(text.type, 'text');
    assert.equal(text.value, 'Highlights information.');
  });

  it('drops the leading paragraph when the marker is alone', () => {
    const alert = createAlert(
      u('blockquote', [
        u('paragraph', [u('text', '[!TIP]')]),
        u('paragraph', [u('text', 'Second paragraph.')]),
      ])
    );

    assert.equal(alert.children.length, 1);
    assert.equal(alert.children[0].children[0].value, 'Second paragraph.');
  });

  it('ignores blockquotes without a known marker', () => {
    assert.equal(createAlert(makeQuote('[!FOOBAR]')), undefined);
  });
});
