import { join } from 'node:path';

import { DISABLED_SECTION } from '#incremental/constants.mjs';
import { GITHUB_BLOB_URL } from '#utils/configuration/constants.mjs';
import getConfig from '#utils/configuration/index.mjs';
import { populate } from '#utils/configuration/templates.mjs';
import { readJSON, writeJSON } from '#utils/file.mjs';
import { groupNodesByModule } from '#utils/generators.mjs';

import { buildDocument } from './utils/document.mjs';
import { resolveSchemaURL } from './utils/schema.mjs';

/**
 * Builds the documents of a chunk of modules in a worker thread.
 *
 * @type {import('./types').Generator['processChunk']}
 */
export async function processChunk(modules, dependencies) {
  return modules.map(({ head, entries }) =>
    buildDocument(head, entries, dependencies)
  );
}

/**
 * Generates one JSON document per input file.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function* generate(
  input,
  worker,
  { incremental = DISABLED_SECTION } = {}
) {
  const config = getConfig('json');

  /** @type {import('./types').Dependencies} */
  const dependencies = {
    schemaURL: resolveSchemaURL(config),
    // Source links resolve against the repository, when one is configured
    sourceURL: config.repository ? populate(GITHUB_BLOB_URL, config) : null,
  };

  // Pages other generators added to the pipeline are theirs to render
  const entries = input.filter(entry => !entry.synthetic && !entry.chunk);

  // One item per module, so a worker gets everything a document needs
  const modules = [...groupNodesByModule(entries).values()].map(nodes => ({
    head: nodes.find(({ heading }) => heading.depth === 1) ?? nodes[0],
    entries: nodes,
  }));

  /**
   * @param {AsyncIterable<typeof modules> | typeof modules} stale
   * @yields {Array<import('./types').Document>}
   */
  async function* build(stale) {
    for await (const chunk of worker.stream(stale, dependencies)) {
      if (config.output) {
        await Promise.all(
          chunk.map(document =>
            writeJSON(
              join(config.output, `${document.path}.json`),
              document,
              config.minify
            )
          )
        );
      }

      yield chunk;
    }
  }

  yield* incremental.reuse(modules, build, {
    /** @param {(typeof modules)[number]} module */
    file: ({ head }) => `${head.path}.json`,
    read: readJSON,
  });
}
