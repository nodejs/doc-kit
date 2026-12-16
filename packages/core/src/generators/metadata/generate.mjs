'use strict';

import GitHubSlugger from 'github-slugger';

import getConfig from '#utils/configuration/index.mjs';
import { loadFromURL } from '#utils/loaders.mjs';

import { moduleSlug } from './utils/slugger.mjs';

/**
 * Process a chunk of API doc files in a worker thread.
 * Called by chunk-worker.mjs for parallel processing.
 *
 * @type {import('./types').Generator['processChunk']}
 */
export async function processChunk(fullInput, itemIndices, typeMap) {
  // Loaded on first use rather than with the generator, so the main thread,
  // which never parses, does not load the TypeScript parser (~40MB of WASM)
  const { parseApiDoc } = await import('./utils/parse.mjs');

  const results = [];

  for (const idx of itemIndices) {
    results.push(...parseApiDoc(fullInput[idx], typeMap));
  }

  return results;
}

/**
 * Generates a flattened list of metadata entries from API docs.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function* generate(inputs, worker) {
  const { metadata: config } = getConfig();

  const typeMap = config.typeMap
    ? JSON.parse(await loadFromURL(config.typeMap))
    : {};

  /** Assign IDs in input order before batches fan out to separate workers. */
  async function* documents() {
    const slugger = new GitHubSlugger();
    const ids = new Map();

    for await (const batch of inputs) {
      yield batch.map(doc => {
        const { path } = doc;
        if (!ids.has(path)) {
          ids.set(path, moduleSlug(path, slugger));
        }
        return { ...doc, api: ids.get(path) };
      });
    }
  }

  for await (const chunkResult of worker.stream(documents(), typeMap)) {
    yield chunkResult.flat();
  }
}
