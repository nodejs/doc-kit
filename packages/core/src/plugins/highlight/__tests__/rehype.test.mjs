import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { load } from '../rehype.mjs';

const lineBreak = { type: 'text', value: '\n' };

/**
 * Creates a code block.
 *
 * @param {string} value - The code
 * @param {string} [language] - Its language
 * @param {string} [meta] - Its metadata
 */
const makeBlock = (value, language, meta) => ({
  type: 'element',
  tagName: 'pre',
  properties: {},
  children: [
    {
      type: 'element',
      tagName: 'code',
      properties: language ? { className: [`language-${language}`] } : {},
      data: { meta },
      children: [{ type: 'text', value }],
    },
  ],
});

const plugin = await load();

/**
 * Runs the plugin on a tree, returning its children.
 *
 * @param {...import('hast').RootContent} children
 */
const run = (...children) => {
  void plugin()({ type: 'root', children });

  return children;
};

describe('load', () => {
  it('gives the plugin with its highlighter', () => {
    assert.equal(plugin.highlighter.resolveLanguage('js'), 'js');
  });

  it('highlights code blocks, with their metadata and language', () => {
    const [short, long] = run(
      makeBlock('a();\n', 'js', 'displayName="main.js" type="module"'),
      { type: 'element', tagName: 'p', properties: {}, children: [] },
      makeBlock('1\n2\n3\n4\n5\n', 'js')
    ).filter(({ tagName }) => tagName === 'pre');

    assert.deepStrictEqual(short.properties.className, [
      'highlights',
      'language-js',
      'no-line-numbers',
      'no-footer',
    ]);
    assert.equal(short.properties.displayName, 'main.js');
    assert.equal(short.properties.type, 'module');
    assert.deepStrictEqual(long.properties.className, [
      'highlights',
      'language-js',
    ]);
  });

  it('leaves code without a language as it is', () => {
    const block = makeBlock('a();');

    assert.deepStrictEqual(run(block), [makeBlock('a();')]);
  });

  it('groups consecutive code blocks as tabs', () => {
    const [tabs, ...rest] = run(
      makeBlock('a', 'cjs', 'displayName="a|b" groupId="g"'),
      lineBreak,
      makeBlock('b', 'mjs', 'active="true"')
    );

    assert.deepStrictEqual(rest, []);
    assert.equal(tabs.tagName, 'CodeTabsWithHash');
    assert.deepStrictEqual(tabs.properties, {
      languages: 'cjs|mjs',
      displayNames: 'ab|',
      defaultTab: '1',
      groupId: 'g',
    });
    assert.deepStrictEqual(
      tabs.children.map(({ properties }) => properties.className.join(' ')),
      [
        'highlights language-cjs no-line-numbers no-footer',
        'highlights language-mjs no-line-numbers no-footer',
      ]
    );
  });
});
