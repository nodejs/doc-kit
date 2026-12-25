'use strict';

import { getProcessor } from '@doc-kit/core/utils/markdown/processor.mjs';
import { u as createTree } from 'unist-builder';

import { createJSXElement } from './ast.mjs';

// What each processor rendered with `memoize`, by the JSON of its nodes
const memoized = new WeakMap();

/**
 * Renders inline nodes as a JSX fragment. It runs synchronously, so without
 * the configured plugins, which may be asynchronous.
 *
 * @param {Array<import('mdast').PhrasingContent>} nodes - The nodes to render.
 * @param {Object} [options]
 * @param {boolean} [options.memoize] - Whether to render the same nodes once,
 * for those that appear many times.
 * @returns {import('estree-jsx').JSXFragment} The rendered nodes.
 */
export const renderAsJSX = (nodes, { memoize = false } = {}) => {
  const processor = getProcessor('jsx-ast', { configured: false });

  /**
   * Runs the nodes through the processor.
   */
  const render = () =>
    processor.runSync(
      createTree('root', [createJSXElement(null, { children: nodes })])
    ).body[0].expression;

  if (!memoize) {
    return render();
  }

  const rendered = memoized.get(processor) ?? new Map();
  const key = JSON.stringify(nodes);

  if (!rendered.has(key)) {
    rendered.set(key, render());
    memoized.set(processor, rendered);
  }

  return rendered.get(key);
};
