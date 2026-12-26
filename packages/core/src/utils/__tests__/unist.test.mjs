import { strictEqual } from 'node:assert/strict';
import { describe, it } from 'node:test';

import { transformNodesToString } from '../unist.mjs';

describe('transformNodesToString', () => {
  it('should transform a list of Nodes into a string', () => {
    const nodes = [
      {
        type: 'paragraph',
        children: [
          {
            type: 'text',
            value: 'Hello, ',
          },
          {
            type: 'strong',
            children: [
              {
                type: 'text',
                value: 'World',
              },
            ],
          },
        ],
      },
    ];
    strictEqual(transformNodesToString(nodes), 'Hello, **World**');
  });
});
