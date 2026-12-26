import { strictEqual } from 'node:assert/strict';
import { describe, it } from 'node:test';

import { u as createTree } from 'unist-builder';

import {
  isLooselyTypedList,
  isStronglyTypedList,
  isTypedListItem,
} from '../utils.mjs';

describe('list predicates', () => {
  describe('isStronglyTypedList', () => {
    it('returns false for non-list nodes', () => {
      strictEqual(isStronglyTypedList(createTree('paragraph', [])), false);
    });

    it('returns false for empty lists', () => {
      strictEqual(isStronglyTypedList(createTree('list', [])), false);
    });

    const cases = [
      {
        name: 'typedListStarters pattern match',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [createTree('text', 'Returns: foo')]),
          ]),
        ]),
        expected: true,
      },
      {
        name: 'direct type annotation pattern',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [createTree('typeAnnotation', 'Type')]),
          ]),
        ]),
        expected: true,
      },
      {
        name: 'inlineCode + space + type annotation pattern',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [
              createTree('inlineCode', 'foo'),
              createTree('text', ' '),
              createTree('typeAnnotation', 'Bar'),
            ]),
          ]),
        ]),
        expected: true,
      },
      {
        name: 'inlineCode without a type annotation',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [
              createTree('inlineCode', 'foo'),
              createTree('text', ' just prose'),
            ]),
          ]),
        ]),
        expected: false,
      },
      {
        name: 'non-matching content',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [
              createTree('inlineCode', 'not a valid prop'),
              createTree('text', ' '),
              createTree('typeAnnotation', 'Bar'),
            ]),
          ]),
        ]),
        expected: false,
      },
    ];

    for (const { name, node, expected } of cases) {
      it(`returns ${expected} for ${name}`, () => {
        strictEqual(isStronglyTypedList(node), expected);
      });
    }
  });

  describe('isLooselyTypedList', () => {
    it('returns false for non-list nodes', () => {
      strictEqual(isStronglyTypedList(createTree('paragraph', [])), false);
    });

    it('returns false for empty lists', () => {
      strictEqual(isStronglyTypedList(createTree('list', [])), false);
    });

    const cases = [
      {
        name: 'typedListStarters pattern match',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [createTree('text', 'Returns: foo')]),
          ]),
        ]),
        expected: true,
      },
      {
        name: 'direct type annotation pattern',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [createTree('typeAnnotation', 'Type')]),
          ]),
        ]),
        expected: true,
      },
      {
        name: 'inlineCode + text pattern',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [
              createTree('inlineCode', 'foo'),
              createTree('text', ' bar'),
            ]),
          ]),
        ]),
        expected: true,
      },
      {
        name: 'non-matching content',
        node: createTree('list', [
          createTree('listItem', [
            createTree('paragraph', [
              createTree('inlineCode', 'not a valid prop'),
              createTree('text', ' '),
              createTree('typeAnnotation', 'Bar'),
            ]),
          ]),
        ]),
        expected: false,
      },
    ];

    for (const { name, node, expected } of cases) {
      it(`returns ${expected} for ${name}`, () => {
        strictEqual(isLooselyTypedList(node), expected);
      });
    }
  });

  describe('isTypedListItem', () => {
    it('returns false for undefined/null items', () => {
      strictEqual(isTypedListItem(undefined), false);
      strictEqual(isTypedListItem(null), false);
    });

    it('returns false for items without children', () => {
      strictEqual(isTypedListItem({}), false);
    });

    const cases = [
      {
        name: 'inlineCode with valid property name',
        item: createTree('listItem', [
          createTree('paragraph', [
            createTree('inlineCode', 'actual'),
            createTree('text', ' '),
            createTree('typeAnnotation', 'Array|string'),
          ]),
        ]),
        expected: true,
      },
      {
        name: 'Returns prefix',
        item: createTree('listItem', [
          createTree('paragraph', [createTree('text', 'Returns: some value')]),
        ]),
        expected: true,
      },
      {
        name: 'direct type annotation',
        item: createTree('listItem', [
          createTree('paragraph', [createTree('typeAnnotation', 'Type')]),
        ]),
        expected: true,
      },
      {
        name: 'plain prose text (no typed prefix)',
        item: createTree('listItem', [
          createTree('paragraph', [
            createTree('text', 'Algorithm complexity: O(N*D), where:'),
          ]),
        ]),
        expected: false,
      },
      {
        name: 'inlineCode with invalid property name',
        item: createTree('listItem', [
          createTree('paragraph', [
            createTree('inlineCode', 'not a valid prop'),
          ]),
        ]),
        expected: false,
      },
    ];

    for (const { name, item, expected } of cases) {
      it(`returns ${expected} for ${name}`, () => {
        strictEqual(isTypedListItem(item), expected);
      });
    }
  });
});
