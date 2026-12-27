import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AST_NODE_TYPES } from '../../constants.mjs';
import { createAttributeNode, createJSXElement } from '../ast.mjs';

describe('createJSXElement', () => {
  it('creates inline element by default', () => {
    const result = createJSXElement('div');
    assert.equal(result.type, AST_NODE_TYPES.MDX.JSX_INLINE_ELEMENT);
    assert.equal(result.name, 'div');
  });

  it('creates block element when specified', () => {
    const result = createJSXElement('div', { inline: false });
    assert.equal(result.type, AST_NODE_TYPES.MDX.JSX_BLOCK_ELEMENT);
  });

  it('handles string children', () => {
    const result = createJSXElement('div', { children: 'text' });
    assert.equal(result.children.length, 1);
    assert.equal(result.children[0].value, 'text');
  });

  it('handles array children', () => {
    const children = [{ type: 'text', value: 'test' }];
    const result = createJSXElement('div', { children });
    assert.deepEqual(result.children, children);
  });

  it('handles attributes', () => {
    const result = createJSXElement('div', { id: 'test' });
    assert.equal(result.attributes.length, 1);
    assert.equal(result.attributes[0].name, 'id');
    assert.equal(result.attributes[0].value, 'test');
  });
});

describe('createAttributeNode', () => {
  it('handles string values', () => {
    const result = createAttributeNode('id', 'test');
    assert.equal(result.name, 'id');
    assert.equal(result.value, 'test');
  });

  it('handles number values', () => {
    const result = createAttributeNode('count', 5);
    assert.equal(result.value, '5');
  });

  it('handles boolean values', () => {
    const result = createAttributeNode('enabled', true);
    assert.equal(result.value, 'true');
  });

  it('handles null values', () => {
    const result = createAttributeNode('data', null);
    assert.equal(result.value, null);
  });

  it('handles object values', () => {
    const result = createAttributeNode('data', { a: 1 });
    assert.equal(
      result.value.type,
      AST_NODE_TYPES.MDX.JSX_ATTRIBUTE_EXPRESSION
    );
    assert.equal(result.value.value, '{"a":1}');
  });

  it('handles array values', () => {
    const result = createAttributeNode('items', [1, 2]);
    assert.equal(
      result.value.type,
      AST_NODE_TYPES.MDX.JSX_ATTRIBUTE_EXPRESSION
    );
    assert.equal(result.value.value, '[1,2]');
  });
});
