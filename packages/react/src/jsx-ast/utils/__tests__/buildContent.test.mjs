import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseWithTypes } from '@doc-kit/core/plugins/type-annotations/utils.mjs';
import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';
import { parseDocument } from '@doc-kit/core/utils/markdown/parse.mjs';

import buildContent, {
  createSourceLink,
  gatherChangeEntries,
  processEntry,
  transformHeadingNode,
} from '../buildContent.mjs';
import { loadHighlighter } from '../highlight.mjs';

await setConfig({ target: ['jsx-ast'] });
await loadHighlighter();

const heading = {
  type: 'heading',
  depth: 3,
  data: { type: 'misc', slug: 's', text: 'Heading' },
  children: [{ type: 'text', value: 'Heading' }],
};

const makeParent = typeText => ({
  children: [
    heading,
    {
      type: 'paragraph',
      children: [{ type: 'text', value: `Type: ${typeText}` }],
    },
  ],
});

describe('transformHeadingNode (deprecation Type -> AlertBox level)', () => {
  it('maps documentation/compilation to info', () => {
    const entry = { api: 'deprecations' };
    const parent = makeParent('Documentation');
    const node = parent.children[0];

    transformHeadingNode(entry, node, 0, parent);

    const alert = parent.children[1];
    const levelAttr = alert.attributes.find(a => a.name === 'level');

    assert.equal(alert.name, 'AlertBox');
    assert.equal(levelAttr.value, 'info');
  });

  it('maps runtime/application to warning', () => {
    const entry = { api: 'deprecations' };
    const parent = makeParent('Runtime');
    const node = parent.children[0];

    transformHeadingNode(entry, node, 0, parent);

    const alert = parent.children[1];
    const levelAttr = alert.attributes.find(a => a.name === 'level');

    assert.equal(alert.name, 'AlertBox');
    assert.equal(levelAttr.value, 'warning');
  });

  it('falls back to danger for unknown types', () => {
    const entry = { api: 'deprecations' };
    const parent = makeParent('SomeOtherThing');
    const node = parent.children[0];

    transformHeadingNode(entry, node, 0, parent);

    const alert = parent.children[1];
    const levelAttr = alert.attributes.find(a => a.name === 'level');

    assert.equal(alert.name, 'AlertBox');
    assert.equal(levelAttr.value, 'danger');
  });
});

describe('gatherChangeEntries', () => {
  it('returns empty array when entry has no changes', () => {
    assert.deepEqual(gatherChangeEntries({}), []);
  });

  it('collects lifecycle changes with formatted labels', () => {
    const result = gatherChangeEntries({
      added: ['v20.0.0', 'v18.0.0'],
      deprecated: 'v22.0.0',
    });

    assert.equal(result.length, 2);
    assert.deepEqual(result[0], {
      versions: ['v20.0.0', 'v18.0.0'],
      label: 'Added in: v20.0.0, v18.0.0',
    });
    assert.deepEqual(result[1], {
      versions: ['v22.0.0'],
      label: 'Deprecated in: v22.0.0',
    });
  });

  it('extracts plain text labels from markdown descriptions', () => {
    const result = gatherChangeEntries({
      changes: [
        {
          version: 'v25.0.0',
          description:
            'Add `modifyPrototype` option to conditionally modify the prototype.',
          'pr-url': 'https://github.com/nodejs/node/pull/123',
        },
      ],
    });

    assert.equal(result.length, 1);
    assert.equal(
      result[0].label,
      'Add `modifyPrototype` option to conditionally modify the prototype.'
    );
    assert.equal(result[0].url, 'https://github.com/nodejs/node/pull/123');
    assert.deepEqual(result[0].versions, ['v25.0.0']);
  });

  it('parses the Markdown description', () => {
    const [change] = gatherChangeEntries({
      changes: [
        { version: 'v25.0.0', description: 'Add `modifyPrototype` option.' },
      ],
    });

    assert.deepEqual(
      change.children.map(({ type }) => type),
      ['text', 'inlineCode', 'text']
    );
  });

  it('unwraps description links when the change links to its pull request', () => {
    const description = 'Superseded by [DEP0111](#DEP0111).';

    const [linked] = gatherChangeEntries({
      changes: [
        {
          version: 'v1.0.0',
          description,
          'pr-url': 'https://example.com/pr/1',
        },
      ],
    });

    const [unlinked] = gatherChangeEntries({
      changes: [{ version: 'v1.0.0', description }],
    });

    const hasLink = ({ children }) =>
      children.some(({ type }) => type === 'link');

    assert.equal(hasLink(linked), false);
    assert.equal(hasLink(unlinked), true);
    assert.equal(linked.label, 'Superseded by DEP0111.');
  });

  it('produces a string label, not an object (regression for [object Object])', () => {
    const result = gatherChangeEntries({
      changes: [
        {
          version: 'v1.0.0',
          description: 'Some **bold** and _italic_ text.',
        },
      ],
    });

    assert.equal(typeof result[0].label, 'string');
    assert.equal(result[0].label, 'Some **bold** and _italic_ text.');
  });

  it('combines lifecycle changes and explicit changes', () => {
    const result = gatherChangeEntries({
      added: 'v20.0.0',
      changes: [
        {
          version: 'v21.0.0',
          description: 'Added new feature.',
          'pr-url': 'https://example.com/pr/1',
        },
      ],
    });

    assert.equal(result.length, 2);
    assert.equal(result[0].label, 'Added in: v20.0.0');
    assert.equal(result[1].label, 'Added new feature.');
  });
});

describe('processEntry', () => {
  const paragraph = value => ({
    type: 'paragraph',
    children: [{ type: 'text', value }],
  });
  const quote = (children, data) => ({ type: 'blockquote', children, data });

  it('keeps what follows the first paragraph of a stability index', () => {
    const more = paragraph('More about it.');
    const index = quote([paragraph('Stability: 1 - Experimental'), more], {
      index: '1',
    });
    const content = { type: 'root', children: [index] };

    processEntry({ api: 'a', content });

    assert.equal(content.children[0].name, 'AlertBox');
    assert.deepEqual(content.children[1], more);
  });

  it('accepts a stability index without a description', () => {
    const index = quote([paragraph('Stability: 2')], { index: '2' });
    const content = { type: 'root', children: [index] };

    processEntry({ api: 'a', content });

    assert.equal(content.children[0].name, 'AlertBox');
  });
});

describe('createSourceLink', () => {
  it('links to nothing without a repository', async () => {
    const { 'jsx-ast': config } = await setConfig({ target: ['jsx-ast'] });

    config.repository = undefined;

    assert.equal(createSourceLink('lib/fs.js'), null);
  });
});

describe('buildContent', () => {
  const build = async (source, data = {}, options = {}) => {
    const { 'jsx-ast': config } = await setConfig({ target: ['jsx-ast'] });

    Object.assign(config, { repository: 'nodejs/node', ...options });

    const content = await parseWithTypes(source, parseDocument);
    const [title] = content.children;

    title.data = { type: 'misc', slug: 'a', text: 'A', name: 'A', ...data };

    const entry = {
      api: 'a',
      path: '/a',
      heading: title,
      content,
      added: 'v1.0.0',
      source_link: 'lib/a.js',
    };

    return buildContent([entry], entry);
  };

  it('puts the history and source of an entry by its heading', async () => {
    const { content } = await build('# A\n\nb');

    assert.match(content, /<h1 id=\\?"a\\?">|id: "a"/);
    assert.match(content, /ChangeHistory, \{/);
    assert.match(content, /Added in: v1\.0\.0/);
    assert.match(content, /nodejs\/node\/blob\/[^"]*lib\/a\.js/);
  });

  it('tags the headings of methods, and shows their signature', async () => {
    const { content } = await build('# `a.b(c)`\n\n- `c` {string} The c', {
      type: 'method',
      name: 'b',
      text: '`a.b(c)`',
    });

    assert.match(content, /DataTag, \{\s*kind: "method"/);
    assert.match(content, /CodeBox, \{/);
    assert.match(content, /SignatureItem, \{/);
  });

  it('names constructors after their class', async () => {
    const { content } = await build('# `new A()`', {
      type: 'ctor',
      name: 'A',
      text: '`new A()`',
    });

    assert.match(content, /A Constructor/);
  });

  it('estimates the reading time only when it is shown', async () => {
    const shown = await build('# A\n\nb', {}, { showReadingTime: true });
    const hidden = await build('# A\n\nb', {}, { showReadingTime: false });

    assert.equal(shown.readingTime, '1 min read');
    assert.equal(hidden.readingTime, undefined);
  });
});
