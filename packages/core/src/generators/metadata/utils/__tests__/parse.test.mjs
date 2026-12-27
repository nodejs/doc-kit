import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { u } from 'unist-builder';
import { visit } from 'unist-util-visit';

import { parseApiDoc } from '../parse.mjs';

const typeMap = {};

const h = (text, depth = 1) => u('heading', { depth }, [u('text', text)]);
const yaml = content => u('html', `<!-- YAML\n${content}\n-->`);
const stability = text => u('blockquote', [u('paragraph', [u('text', text)])]);

const findLink = entry => {
  const paragraph = entry.content.children.find(n => n.type === 'paragraph');
  return paragraph?.children?.find(n => n.type === 'link');
};

describe('parseApiDoc', () => {
  const path = 'fs';

  describe('basic heading', () => {
    it('produces one entry for a single heading', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [u('text', 'Content.')]),
      ]);
      const results = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(results.length, 1);
    });

    it('populates heading data with text and depth', () => {
      const tree = u('root', [h('File System')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.heading.data.text, 'File System');
      assert.strictEqual(entry.heading.depth, 1);
    });
  });

  describe('multiple headings', () => {
    it('produces one entry per heading', () => {
      const tree = u('root', [
        h('Module'),
        u('paragraph', [u('text', 'Intro.')]),
        h('Class Foo', 2),
        u('paragraph', [u('text', 'Class docs.')]),
        h('foo.bar()', 2),
        u('paragraph', [u('text', 'Method docs.')]),
      ]);
      const results = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(results.length, 3);
    });

    it('assigns correct slugs to each entry', () => {
      const tree = u('root', [
        h('First'),
        u('paragraph', [u('text', 'Content A.')]),
        h('Second'),
        u('paragraph', [u('text', 'Content B.')]),
      ]);
      const results = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(results[0].heading.data.slug, 'first');
      assert.strictEqual(results[1].heading.data.slug, 'second');
    });
  });

  describe('deprecation headings', () => {
    it('uses the DEP code as the slug on the deprecations page', () => {
      const tree = u('root', [
        h('DEP0001: http.OutgoingMessage.prototype.flush'),
      ]);
      const [entry] = parseApiDoc({ path: '/deprecations', tree }, typeMap);

      assert.strictEqual(entry.heading.data.slug, 'DEP0001');
    });

    it('does not suffix a code after a similarly named normal heading', () => {
      const tree = u('root', [h('DEP0001'), h('DEP0001: deprecated API')]);
      const entries = parseApiDoc({ path: '/deprecations', tree }, typeMap);

      assert.strictEqual(entries[1].heading.data.slug, 'DEP0001');
    });
  });

  describe('YAML metadata', () => {
    it('uses an `anchor` as the slug, as it is written', () => {
      const tree = u('root', [
        h('Module'),
        h('mapLimit(coll[, callback])', 2),
        yaml('anchor: mapLimit'),
      ]);

      const slugs = parseApiDoc({ path, tree }, typeMap).map(
        ({ heading }) => heading.data.slug
      );

      assert.deepStrictEqual(slugs, ['module', 'mapLimit']);
    });

    it('keeps the slug a string when the `anchor` is a number', () => {
      const tree = u('root', [h('Not Found'), yaml('anchor: 404')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.heading.data.slug, '404');
    });

    it('extracts added_in', () => {
      const tree = u('root', [h('fs'), yaml('added: v0.1.0')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.added, 'v0.1.0');
    });

    it('extracts deprecated_in', () => {
      const tree = u('root', [
        h('oldMethod'),
        yaml('added: v1.0.0\ndeprecated: v2.0.0'),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.added, 'v1.0.0');
      assert.strictEqual(entry.deprecated, 'v2.0.0');
    });

    it('extracts removed_in', () => {
      const tree = u('root', [h('removedMethod'), yaml('removed: v3.0.0')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.removed, 'v3.0.0');
    });

    it('extracts changes', () => {
      const tree = u('root', [
        h('fs.readFile'),
        yaml(
          'added: v0.1.0\n' +
            'changes:\n' +
            '  - version: v7.0.0\n' +
            '    pr-url: https://github.com/nodejs/node/pull/7897\n' +
            '    description: The callback is no longer optional.'
        ),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.changes.length, 1);
      assert.strictEqual(entry.changes[0].version, 'v7.0.0');
      assert.strictEqual(
        entry.changes[0]['pr-url'],
        'https://github.com/nodejs/node/pull/7897'
      );
    });

    it('merges a single value into a list', () => {
      const tree = u('root', [
        h('fs.readFile'),
        yaml('added: [v2.0.0]'),
        yaml('added: v1.0.0'),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.deepStrictEqual(entry.added, ['v2.0.0', 'v1.0.0']);
    });

    it('says where wrong metadata is', () => {
      const tree = u('root', [h('A'), yaml('changes: text')]);

      assert.throws(() => parseApiDoc({ path: '/fs', tree }, typeMap), {
        name: 'InputError',
        message: /^Invalid metadata at \/fs:1:.*\n.*\n.*at changes$/,
      });
    });

    it('overrides what doc-kit sets on the entry', () => {
      const tree = u('root', [
        h('A'),
        u('html', '<!-- YAML\napi: 404\npath: /c\n-->'),
      ]);
      const [entry] = parseApiDoc({ path: '/a', tree }, typeMap);

      // YAML reads it as a number
      assert.strictEqual(entry.api, '404');
      assert.strictEqual(entry.path, '/c');
    });

    it('extracts tags from a plain comment', () => {
      const tree = u('root', [h('method'), u('html', '<!-- legacy -->')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.deepStrictEqual(entry.tags, ['legacy']);
    });
  });

  describe('sections', () => {
    const p = text => u('paragraph', [u('text', text)]);

    it('keeps a quoted or listed heading in the section it is in', () => {
      const tree = u('root', [
        h('A'),
        p('before'),
        u('blockquote', [h('Quoted', 2), p('quoted')]),
        u('list', [u('listItem', [h('Listed', 3)])]),
        p('after'),
        h('B', 2),
      ]);
      const entries = parseApiDoc({ path, tree }, typeMap);

      assert.deepStrictEqual(
        entries.map(({ heading }) => heading.data.text),
        ['A', 'B']
      );
      assert.deepStrictEqual(
        entries[0].content.children.map(({ type }) => type),
        ['heading', 'paragraph', 'blockquote', 'list', 'paragraph']
      );
      assert.strictEqual(entries[1].content.children.length, 1);

      const [, , quote, list] = entries[0].content.children;
      assert.strictEqual(quote.children[0].data.slug, 'quoted');
      assert.strictEqual(list.children[0].children[0].data.slug, 'listed');
    });

    it('starts a section at a heading in a JSX element', () => {
      const tree = u('root', [
        u('mdxJsxFlowElement', { name: 'div' }, [h('A'), h('Inner', 2)]),
        p('after'),
        h('B', 2),
      ]);
      const entries = parseApiDoc({ path, tree, mdx: true }, typeMap);

      assert.deepStrictEqual(
        entries.map(({ heading, content }) => [
          heading.data.text,
          content.children.map(({ type }) => type),
        ]),
        [
          ['A', ['mdxJsxFlowElement', 'paragraph']],
          ['B', ['heading']],
        ]
      );
    });

    it('keeps the content of a document whose headings are all h6', () => {
      const tree = u('root', [h('Small', 6), p('content')]);
      const entries = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entries.length, 1);
      assert.deepStrictEqual(
        entries[0].content.children.map(({ type }) => type),
        ['heading', 'heading', 'paragraph']
      );
    });

    it('names a nested document after its whole path', () => {
      const [entry] = parseApiDoc(
        { path: '/guides/http/intro', tree: u('root', [h('Intro')]) },
        typeMap
      );

      assert.strictEqual(entry.api, 'guides-http-intro');
    });
  });

  describe('Unix manual references', () => {
    const text = value => u('paragraph', [u('text', value)]);

    it('links each reference, leaving the text around it as it is', () => {
      const tree = u('root', [h('A'), text(' see open(2) and\nfg(1p), then ')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.deepStrictEqual(entry.content.children[1].children, [
        u('text', ' see '),
        u(
          'link',
          {
            title: null,
            url: 'https://man7.org/linux/man-pages/man2/open.2.html',
          },
          [u('inlineCode', 'open(2)')]
        ),
        u('text', ' and\n'),
        u(
          'link',
          {
            title: null,
            url: 'https://man7.org/linux/man-pages/man1/fg.1p.html',
          },
          [u('inlineCode', 'fg(1p)')]
        ),
        u('text', ', then '),
      ]);
    });

    it('does not read the text around a reference as Markdown', () => {
      const tree = u('root', [h('A'), text('<b>bold</b> _x_ see open(2)')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.deepStrictEqual(
        entry.content.children[1].children.map(({ type }) => type),
        ['text', 'link']
      );
      assert.strictEqual(
        entry.content.children[1].children[0].value,
        '<b>bold</b> _x_ see '
      );
    });

    it("leaves the references of a link's text alone", () => {
      const tree = u('root', [
        h('A'),
        u('paragraph', [
          u('link', { url: 'https://example.com' }, [
            u('text', 'see write(2)'),
          ]),
        ]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.deepStrictEqual(entry.content.children[1].children[0].children, [
        u('text', 'see write(2)'),
      ]);
    });

    it('links the references of every text of a paragraph', () => {
      const tree = u('root', [
        h('A'),
        u('paragraph', [
          u('text', 'open(2)'),
          u('inlineCode', 'x'),
          u('text', 'close(2)'),
        ]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.deepStrictEqual(
        entry.content.children[1].children.map(({ type }) => type),
        ['link', 'inlineCode', 'link']
      );
    });
  });

  describe('stability index', () => {
    it('captures stability index and description', () => {
      const tree = u('root', [h('fs'), stability('Stability: 2 - Stable')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.stability.data.index, '2');
      assert.strictEqual(entry.stability.data.description, 'Stable');
    });

    it('captures multi-word stability description', () => {
      const tree = u('root', [
        h('crypto'),
        stability('Stability: 1 - Experimental: This API is experimental.'),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(
        entry.stability.data.description,
        'Experimental: This API is experimental.'
      );
    });

    it('ignores stability blockquotes in the documentation file', () => {
      const tree = u('root', [
        h('Stability Index'),
        stability('Stability: 2 - Stable'),
      ]);
      const [entry] = parseApiDoc({ path: '/documentation', tree }, typeMap);

      assert.ok(!('stability' in entry));
    });

    it('has empty stability when no blockquote is present', () => {
      const tree = u('root', [h('fs')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.ok(!('stability' in entry));
    });
  });

  describe('link references', () => {
    it('resolves link references to their definitions', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('linkReference', { identifier: 'ref', referenceType: 'full' }, [
            u('text', 'a link'),
          ]),
        ]),
        u('definition', { identifier: 'ref', url: 'https://example.com' }),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(findLink(entry)?.url, 'https://example.com');
    });

    it('preserves optional title from the definition', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('linkReference', { identifier: 'ref', referenceType: 'full' }, [
            u('text', 'a link'),
          ]),
        ]),
        u('definition', {
          identifier: 'ref',
          url: 'https://example.com',
          title: 'Example link',
        }),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const link = findLink(entry);

      assert.strictEqual(link?.url, 'https://example.com');
      assert.strictEqual(link?.title, 'Example link');
    });

    it('leaves unresolved link references unchanged', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('linkReference', { identifier: 'missing', referenceType: 'full' }, [
            u('text', 'a link'),
          ]),
        ]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const paragraph = entry.content.children.find(
        n => n.type === 'paragraph'
      );
      const unresolved = paragraph?.children?.find(
        n => n.type === 'linkReference'
      );

      assert.strictEqual(findLink(entry), undefined);
      assert.strictEqual(unresolved?.identifier, 'missing');
    });
  });

  describe('image references', () => {
    const findImage = entry => {
      const paragraph = entry.content.children.find(
        n => n.type === 'paragraph'
      );
      return paragraph?.children?.find(n => n.type === 'image');
    };

    it('resolves image references to their definitions', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('imageReference', {
            identifier: 'img',
            alt: 'example',
            referenceType: 'full',
          }),
        ]),
        u('definition', {
          identifier: 'img',
          url: 'https://example.com/image.png',
        }),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const image = findImage(entry);

      assert.strictEqual(image?.url, 'https://example.com/image.png');
      assert.strictEqual(image?.alt, 'example');
      assert.strictEqual(image?.title, undefined);
      assert.strictEqual(
        entry.content.children.some(n => n.type === 'definition'),
        false
      );
    });

    it('preserves optional title from the definition', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('imageReference', {
            identifier: 'img',
            alt: 'example',
            referenceType: 'full',
          }),
        ]),
        u('definition', {
          identifier: 'img',
          url: 'https://example.com/image.png',
          title: 'Example title',
        }),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const image = findImage(entry);

      assert.strictEqual(image?.url, 'https://example.com/image.png');
      assert.strictEqual(image?.alt, 'example');
      assert.strictEqual(image?.title, 'Example title');
    });

    it('leaves unresolved image references unchanged', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('imageReference', {
            identifier: 'missing',
            alt: 'example',
            referenceType: 'full',
          }),
        ]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const paragraph = entry.content.children.find(
        n => n.type === 'paragraph'
      );
      const unresolved = paragraph?.children?.find(
        n => n.type === 'imageReference'
      );

      assert.strictEqual(findImage(entry), undefined);
      assert.strictEqual(unresolved?.identifier, 'missing');
      assert.strictEqual(unresolved?.alt, 'example');
    });

    it('resolves image references nested inside link references', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('linkReference', { identifier: 'ref', referenceType: 'full' }, [
            u('imageReference', {
              identifier: 'img',
              alt: 'example',
              referenceType: 'full',
            }),
          ]),
        ]),
        u('definition', { identifier: 'ref', url: 'https://example.com' }),
        u('definition', {
          identifier: 'img',
          url: 'https://example.com/image.png',
        }),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const link = findLink(entry);
      const image = link?.children?.find(n => n.type === 'image');

      assert.strictEqual(link?.url, 'https://example.com');
      assert.strictEqual(image?.url, 'https://example.com/image.png');
      assert.strictEqual(image?.alt, 'example');
    });
  });

  describe('type references', () => {
    const findAnnotation = entry => {
      const paragraph = entry.content.children.find(
        n => n.type === 'paragraph'
      );
      return paragraph?.children?.find(n => n.type === 'typeAnnotation');
    };

    it('resolves typeAnnotation nodes into links', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [u('typeAnnotation', 'string')]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const annotation = findAnnotation(entry);

      assert.strictEqual(annotation.data.links.length, 1);
      assert.strictEqual(annotation.data.links[0].text, 'string');
    });

    it('makes typeMap links relative to the current document', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [u('typeAnnotation', 'Buffer')]),
      ]);
      const [entry] = parseApiDoc(
        { path, tree },
        { Buffer: 'buffer.html#class-buffer' }
      );

      assert.strictEqual(
        findAnnotation(entry).data.links[0].href,
        'buffer.html#class-buffer'
      );
    });
  });

  describe('URL normalization', () => {
    it('converts .md links to .html', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('link', { url: 'events.md' }, [u('text', 'events')]),
        ]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(findLink(entry)?.url, 'events.html');
    });

    it('converts links to .mdx pages too', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('link', { url: './index.mdx#home' }, [u('text', 'home')]),
        ]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(findLink(entry)?.url, './index.html#home');
    });

    it('preserves hash fragments when converting .md links', () => {
      const tree = u('root', [
        h('fs'),
        u('paragraph', [
          u('link', { url: 'events.md#some-section' }, [u('text', 'events')]),
        ]),
      ]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(findLink(entry)?.url, 'events.html#some-section');
    });
  });

  describe('MDX mode', () => {
    it('defaults the mdx flag to false on entries', () => {
      const tree = u('root', [h('fs')]);
      const [entry] = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(entry.mdx, false);
    });

    it('propagates the mdx flag onto entries', () => {
      const tree = u('root', [h('fs')]);
      const [entry] = parseApiDoc({ path, tree, mdx: true }, typeMap);

      assert.strictEqual(entry.mdx, true);
    });

    it('skips type annotation resolution in MDX mode', () => {
      // MDX trees never contain typeAnnotation nodes in production (there,
      // `{...}` is a real expression) — but even if one appears, the
      // resolution pass must not run.
      const tree = u('root', [
        h('fs'),
        u('paragraph', [u('typeAnnotation', 'string')]),
      ]);
      const [entry] = parseApiDoc({ path, tree, mdx: true }, typeMap);
      const paragraph = entry.content.children.find(
        n => n.type === 'paragraph'
      );
      const annotation = paragraph?.children?.find(
        n => n.type === 'typeAnnotation'
      );

      assert.strictEqual(annotation.data, undefined);
    });
  });

  describe('document without headings', () => {
    it('produces one entry for content with no headings', () => {
      const tree = u('root', [
        u('paragraph', [u('text', 'Just some text without any headings.')]),
      ]);
      const results = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(results.length, 1);
    });

    it('returns an empty array for an empty document', () => {
      const tree = u('root', []);
      const results = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(results.length, 0);
    });
  });

  describe('top-level nodes (YAML frontmatter)', () => {
    it('captures top-level frontmatter in the first entry', () => {
      const tree = u('root', [
        u('yaml', 'layout: home\ncontributors: [shams]'),
        h('First Heading'),
        u('paragraph', [u('text', 'First content.')]),
        h('Second Heading', 2),
        u('paragraph', [u('text', 'Second content.')]),
      ]);
      const results = parseApiDoc({ path, tree }, typeMap);

      assert.strictEqual(results.length, 2);

      const firstContent = results[0].content.children;
      assert.strictEqual(firstContent.length, 3);
      assert.strictEqual(firstContent[0].type, 'yaml');
      assert.strictEqual(firstContent[1].type, 'heading');

      const secondContent = results[1].content.children;
      assert.strictEqual(secondContent.length, 2);
      assert.strictEqual(secondContent[0].type, 'heading');
    });
  });

  describe('source positions', () => {
    it('drops position from every node of an entry', () => {
      const tree = u('root', [
        h('fs'),
        stability('Stability: 2 - Stable'),
        u('paragraph', [u('text', 'Content.')]),
      ]);
      const position = {
        start: { line: 1, column: 1 },
        end: { line: 1, column: 1 },
      };

      visit(tree, node => {
        node.position = position;
      });

      const [entry] = parseApiDoc({ path, tree }, typeMap);
      const positioned = [];

      visit(entry.content, node => {
        if ('position' in node) {
          positioned.push(node.type);
        }
      });

      assert.deepStrictEqual(positioned, []);
      assert.ok(!('position' in entry.heading));
      assert.ok(entry.stability && !('position' in entry.stability));
    });
  });
});
