import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';

import { loadHighlighter } from '../highlight.mjs';
import {
  createSignatureTable,
  generateSignature,
  insertSignatureCodeBlock,
} from '../signature.mjs';

await setConfig({ target: ['jsx-ast'] });
await loadHighlighter();

describe('generateSignature', () => {
  describe('function signatures', () => {
    it('preserves already spaced union return types', () => {
      const sig = generateSignature('bar', {
        params: [],
        return: { type: 'Promise<string> | undefined' },
      });

      assert.strictEqual(sig, 'bar(): Promise<string> | undefined');
    });

    it('omits return type when undefined', () => {
      const sig = generateSignature('baz', {
        params: [],
        return: undefined,
      });

      assert.strictEqual(sig, 'baz(): void');
    });

    it('handles empty return type', () => {
      const sig = generateSignature('test', {
        params: [],
        return: null,
      });

      assert.strictEqual(sig, 'test(): void');
    });

    it('prefixes a constructor and infers its return type', () => {
      const sig = generateSignature(
        'Constructor',
        {
          params: [],
          return: undefined,
        },
        { type: 'ctor' }
      );

      // Node's docs omit `Returns:` on constructors, but a constructor never
      // returns `void` — it yields an instance of its own class.
      assert.strictEqual(sig, 'new Constructor(): Constructor');
    });

    it('keeps an explicit return type on a constructor', () => {
      const sig = generateSignature(
        'Constructor',
        {
          params: [],
          return: { type: 'net.Socket' },
        },
        { type: 'ctor' }
      );

      assert.strictEqual(sig, 'new Constructor(): net.Socket');
    });

    it('falls back when a return entry carries no type', () => {
      const sig = generateSignature(
        'noType',
        {
          params: [],
          return: { type: undefined },
        },
        { type: 'method' }
      );

      assert.strictEqual(sig, 'noType(): void');
    });
  });

  describe('parameters', () => {
    it('handles single parameter without optional flag or default', () => {
      const sig = generateSignature('singleParam', {
        params: [{ name: 'value', optional: false }],
        return: undefined,
      });

      assert.strictEqual(sig, 'singleParam(value): void');
    });

    it('handles multiple parameters', () => {
      const sig = generateSignature('multiParam', {
        params: [
          { name: 'first', optional: false },
          { name: 'second', optional: false },
        ],
        return: undefined,
      });

      assert.strictEqual(sig, 'multiParam(first, second): void');
    });

    it('marks optional parameters with question mark', () => {
      const sig = generateSignature('optionalParam', {
        params: [
          { name: 'required', optional: false },
          { name: 'optional', optional: true },
        ],
        return: undefined,
      });

      assert.strictEqual(sig, 'optionalParam(required, optional?): void');
    });

    it('marks parameters with defaults as optional', () => {
      const sig = generateSignature('defaultParam', {
        params: [
          { name: 'normal', optional: false },
          { name: 'withDefault', optional: false, default: 'defaultValue' },
        ],
        return: undefined,
      });

      assert.strictEqual(sig, 'defaultParam(normal, withDefault?): void');
    });

    it('handles parameters that are both optional and have defaults', () => {
      const sig = generateSignature('bothOptionalAndDefault', {
        params: [{ name: 'param', optional: true, default: 'value' }],
        return: undefined,
      });

      assert.strictEqual(sig, 'bothOptionalAndDefault(param?): void');
    });

    it('handles empty params array', () => {
      const sig = generateSignature('noParams', {
        params: [],
        return: { type: 'string' },
      });

      assert.strictEqual(sig, 'noParams(): string');
    });

    it('handles params without optional property', () => {
      const sig = generateSignature('implicitOptional', {
        params: [{ name: 'param1' }, { name: 'param2', default: 'value' }],
        return: undefined,
      });

      assert.strictEqual(sig, 'implicitOptional(param1, param2?): void');
    });
  });

  describe('class signatures', () => {
    it('generates class signature with extends clause', () => {
      const sig = generateSignature('MyClass', {
        params: [],
        extends: { type: 'BaseClass' },
      });

      assert.strictEqual(sig, 'class MyClass extends BaseClass');
    });

    it('does not prefix a class signature', () => {
      const sig = generateSignature(
        'MyClass',
        {
          params: [],
          extends: { type: 'BaseClass' },
        },
        { type: 'class' }
      );

      assert.strictEqual(sig, 'class MyClass extends BaseClass');
    });

    it('ignores params and return type for class with extends', () => {
      const sig = generateSignature('MyClass', {
        params: [{ name: 'ignored', optional: false }],
        return: { type: 'ignored' },
        extends: { type: 'BaseClass' },
      });

      assert.strictEqual(sig, 'class MyClass extends BaseClass');
    });

    it('generates function signature when no extends present', () => {
      const sig = generateSignature(
        'MyClass',
        {
          params: [{ name: 'param', optional: false }],
          return: { type: 'MyClass' },
        },
        { type: 'ctor' }
      );

      assert.strictEqual(sig, 'new MyClass(param): MyClass');
    });
  });

  describe('edge cases', () => {
    it('handles null return type', () => {
      const sig = generateSignature('nullReturn', {
        params: [],
        return: null,
      });

      assert.strictEqual(sig, 'nullReturn(): void');
    });

    it('handles missing extends property', () => {
      const sig = generateSignature('NoExtends', {
        params: [{ name: 'param' }],
        return: { type: 'void' },
      });

      assert.strictEqual(sig, 'NoExtends(param): void');
    });
  });
});

describe('insertSignatureCodeBlock', () => {
  it('highlights the signature of a heading', () => {
    const data = { type: 'method', name: 'fn', text: '`fn(a)`' };
    const children = [];

    insertSignatureCodeBlock({ children }, { data }, 0);

    const [{ data: element, children: boxes }] = children;

    assert.deepStrictEqual(element, {
      hName: 'div',
      hProperties: { className: ['signature'] },
    });
    assert.equal(boxes[0].name, 'CodeBox');
  });

  it('keeps the list of a class that extends a link', () => {
    const text = value => ({ type: 'text', value });
    const link = { type: 'link', url: '#base', children: [text('Base')] };
    const paragraph = {
      type: 'paragraph',
      children: [text('Extends: '), link],
    };
    const list = {
      type: 'list',
      children: [{ type: 'listItem', children: [paragraph] }],
    };
    const heading = {
      type: 'heading',
      data: { type: 'class', text: 'Class: `Gzip`', name: 'Gzip' },
    };
    const parent = { children: [heading, list] };

    insertSignatureCodeBlock(parent, heading, 1);

    assert.deepEqual(parent.children, [heading, list]);
  });

  it('marks the listed parameters that are optional in the heading', () => {
    const item = name => ({
      type: 'listItem',
      children: [
        {
          type: 'paragraph',
          children: [
            { type: 'inlineCode', value: name },
            { type: 'text', value: ' ' },
            { type: 'typeAnnotation', value: 'Object' },
          ],
        },
      ],
    });

    const list = { type: 'list', children: [item('coll'), item('callback')] };
    const data = {
      type: 'method',
      name: 'mapLimit',
      text: '`mapLimit(coll[, callback])`',
    };

    insertSignatureCodeBlock({ children: [list] }, { data }, 0);

    assert.deepStrictEqual(
      list.children.map(child => child.data),
      [undefined, { optional: true }]
    );
  });
});

describe('createSignatureTable', () => {
  const text = value => ({ type: 'text', value });
  const code = value => ({ type: 'inlineCode', value });
  const type = value => ({ type: 'typeAnnotation', value });
  const strong = value => ({ type: 'strong', children: [text(value)] });
  const item = (nodes, ...blocks) => ({
    type: 'listItem',
    children: [{ type: 'paragraph', children: nodes }, ...blocks],
  });

  /**
   * An element's attributes as an object, and its children.
   *
   * @param {import('unist').Parent} node
   */
  const read = ({ name, attributes, children }) => ({
    tag: name,
    props: Object.fromEntries(
      attributes.map(attribute => [
        attribute.name,
        attribute.value?.value ?? attribute.value,
      ])
    ),
    children,
  });

  const readItem = (...args) =>
    read(createSignatureTable([item(...args)]).children[0]);

  it('titles tables of attributes, but not a lone return value', () => {
    const named = createSignatureTable([item([code('a')])]);
    const returned = createSignatureTable([
      item([text('Returns: '), type('A')]),
    ]);

    assert.deepEqual(read(named).props, { title: 'Attributes' });
    assert.deepEqual(read(returned).props, {});
  });

  it('gives items their name and type, and their description as content', () => {
    const { tag, props, children } = readItem([
      code('a'),
      text(' '),
      type('A'),
      text('   - The a.'),
    ]);

    assert.equal(tag, 'SignatureItem');
    assert.deepEqual(props, {
      name: 'a',
    });
    assert.deepEqual(children.map(read), [
      { tag: 'span', props: { slot: 'type' }, children: [type('A')] },
      {
        tag: 'span',
        props: { slot: 'description' },
        children: [text('The a.')],
      },
    ]);
  });

  it('describes an item with its further blocks', () => {
    const block = { type: 'code', value: 'run();' };
    const { children } = readItem([code('a')], block);

    assert.deepEqual(children[0].children, [block]);
  });

  it('leaves out the description an item does not have', () => {
    assert.deepEqual(readItem([code('a')]).children, []);
  });

  it('names return values after their prefix', () => {
    const { props } = readItem([text('Returns: '), type('A')]);

    assert.equal(props.name, 'Returns');
    assert.equal(props.kind, 'return');
  });

  it('marks items with a default, or optional in the heading', () => {
    const withDefault = [
      code('a'),
      text(' '),
      strong('Default:'),
      text(' '),
      code('1'),
    ];
    const optional = { ...item([code('a')]), data: { optional: true } };
    const [node] = createSignatureTable([optional]).children;

    assert.equal(readItem(withDefault).props.optional, 'true');
    assert.equal(read(node).props.optional, 'true');
  });

  it('nests the items of nested lists', () => {
    const { children } = readItem([code('a'), text(' A.')], {
      type: 'list',
      children: [item([code('b')])],
    });

    assert.deepEqual(
      children.map(child => read(child).tag),
      ['span', 'SignatureItem']
    );
    assert.equal(read(children[1]).props.name, 'b');
  });
});
