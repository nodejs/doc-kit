import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import getConfig, {
  setConfig,
} from '@doc-kit/core/utils/configuration/index.mjs';
import { parseDocument } from '@doc-kit/core/utils/markdown/parse.mjs';
import { Fragment, h, toChildArray } from 'preact';
import { renderToString } from 'preact-render-to-string';
import * as runtime from 'preact/jsx-runtime';

import { ELEMENTS, JSX_IMPORTS } from '../../../html/constants.mjs';
import { createJSXElement } from '../ast.mjs';
import { compilePage } from '../compile.mjs';
import { loadHighlighter } from '../highlight.mjs';

await setConfig({ target: ['@doc-kit/generator-react/jsx-ast'] });

await loadHighlighter();

// Renders each component as an element of its name
const components = {
  ...Object.fromEntries(Object.keys(JSX_IMPORTS).map(name => [name, name])),
  ...ELEMENTS,
  Foo: 'Foo',
  StaticMarkup: ({ html }) => h(Fragment, { tpl: [html] }),
};

/**
 * Compiles a page and renders it.
 *
 * @param {import('mdast').Root} tree
 * @param {Record<string, import('preact').ComponentType>} [overrides] - Components to render as they are
 */
const render = async (tree, overrides) => {
  // eslint-disable-next-line typescript/no-implied-eval -- how pages are rendered
  const evaluate = new Function(await compilePage(tree));

  return renderToString(
    h(evaluate(runtime).default, {
      components: { ...components, ...overrides },
    })
  );
};

const compile = (source, options) => render(parseDocument(source, options));

/**
 * The attributes of the tabs in a page.
 *
 * @param {string} content
 */
const tabs = content => /<CodeTabs ([^>]*)>/.exec(content)?.[1];

describe('compilePage', () => {
  it('turns content without components into HTML', async () => {
    const code = await compilePage(parseDocument('# a\n\nb <i>c</i> &lt;'));

    assert.match(
      code,
      /StaticMarkup, \{ html: "<h1>a<\/h1>\\n<p>b <i>c<\/i> &lt;<\/p>" \}/
    );
  });

  it('highlights code, in raw HTML too', async () => {
    for (const markdown of [
      '```js\na;\n```',
      '<pre><code class="language-js">a;</code></pre>',
    ]) {
      assert.match(
        await compile(markdown),
        /^<CodeBox class="shiki .* language-js .*><code><span class="line">/s
      );
    }
  });

  it('ends code in raw HTML at its last line', async () => {
    const content = await compile(
      '<pre><code class="language-js">  a;\n</code></pre>'
    );

    assert.match(content, /^<CodeBox class="[^"]* no-footer"/);
    assert.equal(content.match(/class="line"/g).length, 1);
    assert.match(content, /class="line"><span[^>]*> {2}a/);
  });

  it('makes tabs of code blocks next to each other', async () => {
    const content = await compile(
      '```cjs displayName="a.js"\n1;\n```\n\n```\n2\n```\n\nb\n\n```js\n3;\n```'
    );

    assert.equal(
      tabs(content),
      'languages="cjs|text" displayNames="a.js|" defaultTab="0"'
    );
    assert.equal(content.match(/<CodeBox/g).length, 3);
  });

  it('labels the cells of tables, and wraps them', async () => {
    assert.match(
      await compile('| a | b |\n| - | - |\n| 1 | 2 |'),
      /<div class="overflow-container"><table>.*<td data-label="a">1<\/td>\s*<td data-label="b">2/s
    );
  });

  it('makes components of blockquotes and alerts, nested too', async () => {
    const content = await compile('> a\n>\n> > [!NOTE]\n> > b');

    assert.match(
      content,
      /^<Blockquote>.*<AlertBox level="neutral" title="Note">.*<\/Blockquote>$/s
    );
  });

  it('compiles MDX', async () => {
    const content = await compile(
      '<Foo a={[1]} {...{ b: 2 }}>\n  c {1 + 1}\n</Foo>\n\n**d**',
      { mdx: true }
    );

    assert.match(content, /^<Foo a="1" b="2">.*c 2.*<\/Foo>/s);
    assert.match(content, /<strong>d<\/strong>/);
  });

  it('keeps the children of configured components apart', async () => {
    /**
     * Puts each of its children in an item.
     */
    const Foo = ({ children }) =>
      toChildArray(children).map(child => h('li', null, child));

    const content = await render(
      parseDocument('<Foo>\n\na\n\nb\n\n</Foo>', { mdx: true }),
      { Foo }
    );

    assert.equal(content, '<li><p>a</p></li><li><p>b</p></li>');
  });

  it('keeps types next to configured components', async () => {
    const content = await render({
      type: 'root',
      children: [
        createJSXElement('Foo', { inline: false, children: 'a' }),
        {
          type: 'paragraph',
          children: [{ type: 'typeAnnotation', value: 'string' }],
        },
      ],
    });

    assert.match(content, /<Foo>a<\/Foo>\s*<p><code class="type">string</);
  });

  it('still turns content into HTML around other components', async () => {
    for (const source of ['<Foo />\n\na', '<AlertBox>\n\na\n\n</AlertBox>']) {
      assert.match(
        await compilePage(parseDocument(source, { mdx: true })),
        /StaticMarkup, \{ html: "(\\n)?<p>a<\/p>" \}/
      );
    }
  });

  it('gives the footnotes of each page their own ids', async () => {
    const tree = parseDocument('a[^1]\n\n[^1]: b');

    for (const api of ['fs', 'os']) {
      const code = await compilePage(structuredClone(tree), api);

      assert.ok(code.includes(`user-content-${api}-fn-1`));
    }
  });

  it('ignores what MDX imports, as components are configured', async () => {
    assert.match(
      await compile('import Foo from "./foo.jsx"\n\n<Foo />', { mdx: true }),
      /<Foo>/
    );
  });

  it('renders nodes as their `hName` says', async () => {
    const text = value => ({ type: 'text', value });

    const content = await render({
      type: 'root',
      children: [
        {
          type: 'paragraph',
          data: { hProperties: { id: 'b' } },
          children: [
            text('a'),
            { type: 'c', value: 'd', data: { hName: 'i' } },
            { type: 'e', data: { hName: 'u', hChildren: [text('f')] } },
          ],
        },
        { type: 'code', value: 'g' },
        { type: 'code', value: 'h', data: { hName: 'figure' } },
      ],
    });

    assert.match(content, /<p id="b">a<i>d<\/i><u>f<\/u><\/p>/);
    assert.match(content, /<figure>h<\/figure>/);
  });
});

describe('hastPlugins', () => {
  const configure = (...sources) => {
    getConfig('jsx-ast').parser = {
      hastPlugins: sources.map(
        source => `data:text/javascript,export default ${source}`
      ),
    };
  };

  afterEach(() => configure());

  it('run on the HTML of pages, before the built-in changes', async () => {
    configure(
      '{ name: "a", element: { filter: ["img"], visit: (node, context) => context.setProperty(node, "loading", "lazy") } }',
      '{ name: "b", element: { filter: ["hr"], visit: (node, context) => context.replaceNode(node, { type: "element", tagName: "table", properties: {}, children: [] }) } }'
    );

    const content = await compile('![a](b.png)\n\n---');

    assert.match(content, /<img [^>]*loading="lazy"/);
    assert.match(content, /<div class="overflow-container"><table>/);
  });

  it('can be async', async () => {
    configure(
      '{ name: "a", async text(node, context) { context.replaceNode(node, { type: "text", value: "b" }) } }'
    );

    assert.match(await compile('a'), /<p>b<\/p>/);
  });
});
