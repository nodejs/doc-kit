'use strict';

import { getProcessor } from '@doc-kit/core/utils/markdown/processor.mjs';
import { memoize } from '@doc-kit/core/utils/misc.mjs';
import { u as createTree } from 'unist-builder';

import { createJSXElement } from './ast.mjs';

/**
 * Runs inline nodes through a processor.
 *
 * @param {import('unified').Processor} processor
 * @param {Array<import('mdast').PhrasingContent>} nodes
 * @returns {import('estree-jsx').JSXFragment}
 */
const render = (processor, nodes) =>
  processor.runSync(
    createTree('root', [createJSXElement(null, { children: nodes })])
  ).body[0].expression;

const renderOnce = memoize(render);

/**
 * Renders inline nodes as a JSX fragment. It runs synchronously, so without
 * the configured plugins, which may be asynchronous.
 *
 * @param {Array<import('mdast').PhrasingContent>} nodes - The nodes to render.
 * @param {Object} [options]
 * @param {boolean} [options.memoize] - Whether to render the same nodes once,
 * for those that appear many times. The result is shared: don't mutate it.
 * @returns {import('estree-jsx').JSXFragment} The rendered nodes.
 */
export const renderAsJSX = (nodes, options) =>
  (options?.memoize ? renderOnce : render)(
    getProcessor('jsx-ast', { configured: false }),
    nodes
  );
