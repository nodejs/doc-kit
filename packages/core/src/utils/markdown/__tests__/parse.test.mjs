import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadParser, parseDocument } from '../parse.mjs';

describe('parseDocument', () => {
  it('parses GFM', () => {
    const { children } = parseDocument('| a |\n| - |');

    assert.equal(children[0].type, 'table');
  });

  it('parses MDX', () => {
    const { children } = parseDocument('<A />', { mdx: true });

    assert.equal(children[0].type, 'mdxJsxFlowElement');
  });

  it('leaves the frontmatter to `ast`', () => {
    const { children } = parseDocument('---\na: b\n---', {
      features: { frontmatter: true },
    });

    assert.notEqual(children[0].type, 'yaml');
  });
});

describe('loadParser', () => {
  it('loads a module', async () => {
    const parse = await loadParser(
      'data:text/javascript,export default () => 1'
    );

    assert.equal(parse(), 1);
  });

  it('gives satteri its options', async () => {
    const plugin =
      '{ name: "a", inlineMath: (node, context) => context.replaceNode(node, { type: "text", value: context.fileURL.pathname + node.value }) }';

    const parse = await loadParser({
      features: { math: true },
      mdastPlugins: [`data:text/javascript,export default ${plugin}`],
    });

    const { children } = parse('$b$', { path: '/a.md' });

    assert.equal(children[0].children[0].value, '/a.mdb');
  });

  it('rejects a module that exports no function', async () => {
    await assert.rejects(loadParser('data:text/javascript,export default 1'), {
      name: 'TypeError',
      message: /must default-export a function$/,
    });
  });
});
