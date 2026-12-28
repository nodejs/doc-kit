import { DISABLED_SECTION } from '#incremental/constants.mjs';
import getConfig from '#utils/configuration/index.mjs';
import { loadFromURL } from '#utils/loaders.mjs';
import { validateStringRecord } from '#utils/validation.mjs';

/**
 * Process a chunk of API doc files in a worker thread.
 * Called by chunk-worker.mjs for parallel processing.
 *
 * @type {import('./types').Generator['processChunk']}
 */
export async function processChunk(documents, typeMap) {
  // Loaded on first use rather than with the generator, so the main thread,
  // which never parses, does not load the TypeScript parser (~40MB of WASM)
  const { parseApiDoc } = await import('./utils/parse.mjs');

  // One list of entries per file, so each file's result can be stored
  return documents.map(document => parseApiDoc(document, typeMap));
}

/**
 * Generates a flattened list of metadata entries from API docs.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function* generate(
  inputs,
  worker,
  { incremental = DISABLED_SECTION } = {}
) {
  const { metadata: config } = getConfig();

  const typeMap = config.typeMap
    ? validateStringRecord(
        JSON.parse(await loadFromURL(config.typeMap)),
        `type map "${config.typeMap}"`
      )
    : {};

  await incremental.salt(() => [typeMap]);

  // Stream chunks as they complete - allows dependent generators
  // to start collecting/preparing while we're still processing
  const entries = incremental.reuse(inputs, stale =>
    worker.stream(stale, typeMap)
  );

  for await (const chunkResult of entries) {
    yield chunkResult.flat();
  }
}
