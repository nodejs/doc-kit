import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { hastToHtml } from 'satteri';

import { createHighlighter } from '../highlighter.mjs';

const dir = mkdtempSync(join(tmpdir(), 'doc-kit-shiki-'));

/**
 * Highlights code, as HTML.
 *
 * @param {import('../highlighter.mjs').SyntaxHighlighter} highlighter
 * @param {string} code
 * @param {string} lang
 */
const highlight = (highlighter, code, lang) =>
  hastToHtml(highlighter.highlightToHast(code, lang));

/**
 * Writes a module, returning its path.
 *
 * @param {string} name
 * @param {string} source
 */
const writeModule = (name, source) => {
  writeFileSync(join(dir, name), source);

  return join(dir, name);
};

const grammar = {
  name: 'oxcconf',
  displayName: 'Oxc Config',
  scopeName: 'source.oxcconf',
  patterns: [{ match: '\\bon\\b', name: 'keyword.control.oxcconf' }],
};

describe('createHighlighter', () => {
  it('highlights every language Shiki bundles, in the default themes', async () => {
    const highlighter = await createHighlighter();

    assert.equal(highlighter.resolveLanguage('rust'), 'rust');
    assert.equal(highlighter.resolveLanguage('oxcconf'), 'text');
    assert.deepStrictEqual(highlighter.shiki.getLoadedThemes(), [
      'github-light-default',
      'nord',
    ]);
  });

  it('takes more languages, aliases, themes, and transformers', async () => {
    const highlighter = await createHighlighter({
      langs: [
        grammar,
        writeModule(
          'grammar.json',
          JSON.stringify({ ...grammar, name: 'json-conf', scopeName: 'json' })
        ),
      ],
      langAlias: { conf: 'ini' },
      themes: {
        light: 'github-light',
        dark: writeModule('theme.json', JSON.stringify({ type: 'dark' })),
      },
      transformers: [
        writeModule(
          'transformers.mjs',
          `export default [{
            line(node) {
              this.addClassToHast(node, 'tagged');
            },
          }];`
        ),
      ],
    });

    assert.equal(highlighter.resolveLanguage('oxcconf'), 'oxcconf');
    assert.equal(highlighter.resolveLanguage('json-conf'), 'json-conf');
    assert.equal(
      highlight(highlighter, '[section]', 'conf'),
      highlight(highlighter, '[section]', 'ini')
    );

    // A theme without a name is named after its scheme
    assert.deepStrictEqual(highlighter.shiki.getLoadedThemes(), [
      'github-light',
      'custom-dark',
    ]);

    assert.match(
      highlight(highlighter, 'minify on', 'oxcconf'),
      /class="line tagged"/
    );
  });

  it('lets transformers change the <pre> and <code>', async () => {
    const highlighter = await createHighlighter({
      transformers: [
        writeModule(
          'elements.mjs',
          `export default {
            enforce: 'post',
            pre(node) {
              node.properties = { ...node.properties, id: 'a' };
            },
            code(node) {
              node.properties.id = 'b';
            },
          };`
        ),
      ],
    });

    const { children } = highlighter.highlightToHast('a < b', 'text');

    assert.equal(children[0].properties.id, 'a');
    assert.equal(children[0].children[0].properties.id, 'b');
  });

  for (const [scheme, theme] of [
    ['light', 'github-light'],
    ['dark', 'github-dark'],
  ]) {
    it(`highlights in the ${scheme} theme alone without another`, async () => {
      const highlighter = await createHighlighter({
        themes: { [scheme]: theme },
      });

      assert.deepStrictEqual(highlighter.shiki.getLoadedThemes(), [theme]);

      const html = highlight(highlighter, 'const on = 1', 'ts');

      assert.match(html, /style="color:#/);
      assert.doesNotMatch(html, /--shiki-/);
    });
  }

  it('registers a bundled language once code in it is highlighted', async () => {
    const highlighter = await createHighlighter({
      langAlias: { py: 'python' },
    });
    const loaded = () => highlighter.shiki.getLoadedLanguages();

    // Rust stands for any bundled language nothing aliases (JavaScript's
    // aliases lead to TypeScript)
    assert.ok(!loaded().includes('python'));
    assert.ok(!loaded().includes('rust'));

    // By its name, an alias of its own, or one of the options
    assert.equal(highlighter.resolveLanguage('py'), 'python');
    assert.equal(highlighter.resolveLanguage('rs'), 'rs');

    assert.ok(loaded().includes('python'));
    assert.ok(loaded().includes('rust'));

    assert.equal(highlighter.resolveLanguage(undefined), 'text');
    assert.equal(highlighter.resolveLanguage('plaintext'), 'plaintext');
  });

  it('highlights JavaScript as TypeScript, and C++ as C', async () => {
    const highlighter = await createHighlighter();
    const loaded = () => highlighter.shiki.getLoadedLanguages();

    for (const language of ['javascript', 'JS', 'mjs', 'cjs']) {
      assert.equal(highlighter.resolveLanguage(language), 'typescript');
    }

    assert.equal(highlighter.resolveLanguage('cpp'), 'c');
    assert.equal(highlighter.resolveLanguage('c++'), 'c');
    assert.ok(!loaded().includes('cpp'));

    // Even once a grammar that has them as its own aliases is registered
    assert.equal(highlighter.resolveLanguage('coffee'), 'coffee');
    assert.ok(loaded().includes('javascript'));
    assert.equal(highlighter.resolveLanguage('js'), 'typescript');

    // Not the names every object inherits
    assert.equal(highlighter.resolveLanguage('constructor'), 'text');
  });

  it('takes configured aliases over the default ones', async () => {
    const highlighter = await createHighlighter({
      langAlias: { cpp: 'cpp' },
    });

    assert.equal(highlighter.resolveLanguage('cpp'), 'cpp');
    assert.ok(highlighter.shiki.getLoadedLanguages().includes('cpp'));
  });

  it('follows configured aliases, and finds languages named in any case', async () => {
    const highlighter = await createHighlighter({
      langs: [{ ...grammar, name: 'OxcConf', scopeName: 'source.oxcconf2' }],
      langAlias: {
        a: 'b',
        b: 'python',
        loop: 'pool',
        pool: 'loop',
        oc: 'OxcConf',
        conf: 'INI',
        MyConf: 'ini',
      },
    });

    assert.equal(highlighter.resolveLanguage('a'), 'python');
    assert.equal(highlighter.resolveLanguage('loop'), 'text');
    assert.equal(highlighter.resolveLanguage('Python'), 'python');
    assert.equal(highlighter.resolveLanguage('oc'), 'OxcConf');
    assert.equal(highlighter.resolveLanguage('conf'), 'ini');
    assert.equal(highlighter.resolveLanguage('MYCONF'), 'ini');
  });

  it('highlights with a language of `langs` an alias leads to', async () => {
    const highlighter = await createHighlighter({
      langs: [
        {
          ...grammar,
          name: 'javascript',
          aliases: ['js'],
          scopeName: 'source.oxc-js',
        },
      ],
      langAlias: { js: 'javascript' },
    });

    assert.equal(highlighter.resolveLanguage('js'), 'javascript');
    assert.match(highlight(highlighter, 'minify on', 'js'), /--shiki-dark/);
    assert.ok(!highlighter.shiki.getLoadedLanguages().includes('typescript'));
    assert.equal(highlighter.resolveLanguage('mjs'), 'typescript');
  });

  it('lists the bundled languages without registering them', async () => {
    const highlighter = await createHighlighter({ langs: [grammar] });

    assert.deepStrictEqual(
      highlighter.langs.find(({ name }) => name === 'rust'),
      { name: 'rust', displayName: 'Rust', aliases: ['rs'] }
    );
    assert.equal(highlighter.langs.at(-1), grammar);
    assert.ok(!highlighter.shiki.getLoadedLanguages().includes('rust'));
  });

  it('registers the bundled languages a language embeds', async () => {
    const highlighter = await createHighlighter({
      langs: [
        {
          ...grammar,
          name: 'oxcscript',
          scopeName: 'source.oxcscript',
          embeddedLangs: ['javascript'],
          patterns: [{ include: 'source.js' }],
        },
      ],
    });

    assert.match(
      highlight(highlighter, 'const on = 1', 'oxcscript'),
      /--shiki-dark/
    );
  });

  it('registers the bundled languages a language embeds lazily', async () => {
    const highlighter = await createHighlighter({
      langs: [
        {
          ...grammar,
          name: 'oxcdoc',
          scopeName: 'source.oxcdoc',
          embeddedLangsLazy: ['rust'],
          patterns: [{ include: 'source.rust' }],
        },
      ],
    });

    assert.ok(highlighter.shiki.getLoadedLanguages().includes('rust'));
  });

  it('gives the same highlighter for the same options', async () => {
    const highlighter = await createHighlighter({ langs: [grammar] });

    assert.equal(await createHighlighter({ langs: [grammar] }), highlighter);
    assert.notEqual(await createHighlighter(), highlighter);
  });
});
