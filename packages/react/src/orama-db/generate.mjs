import { join } from 'node:path';

import { DISABLED_SECTION } from '@doc-kit/core/incremental/constants.mjs';
import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { writeFile } from '@doc-kit/core/utils/file.mjs';
import { groupNodesByModule, once } from '@doc-kit/core/utils/generators.mjs';
import { transformNodeToString } from '@doc-kit/core/utils/unist.mjs';
import { create, save, insertMultiple } from '@orama/orama';

import { OUTPUT_FILE, SCHEMA } from './constants.mjs';
import { buildHierarchicalTitle } from './utils/title.mjs';

/**
 * Indexes the documents in a worker thread. The index is only returned when it
 * isn't written, as copying it between threads takes as long as making it.
 *
 * @type {import('./types').Generator['processChunk']}
 */
export async function processChunk([documents]) {
  const config = getConfig('orama-db');
  const db = create({ schema: SCHEMA });

  await insertMultiple(db, documents);

  const index = save(db);

  if (!config.output) {
    return index;
  }

  await writeFile(
    join(config.output, OUTPUT_FILE),
    config.minify ? JSON.stringify(index) : JSON.stringify(index, null, 2)
  );

  return undefined;
}

/**
 * Generates the Orama database.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function generate(
  input,
  worker,
  { incremental = DISABLED_SECTION } = {}
) {
  const stale = incremental.partition([input], {
    /** @returns {string} */
    files: () => OUTPUT_FILE,
  });

  if (stale.length === 0) {
    return undefined;
  }

  const apiGroups = groupNodesByModule(input);

  // Process all API groups and flatten into a single document array
  const documents = Array.from(apiGroups.values()).flatMap(headings =>
    headings.map((entry, index) => {
      const hierarchicalTitle = buildHierarchicalTitle(headings, index);

      const paragraph = entry.content.children.find(
        child => child.type === 'paragraph'
      );

      const href = `${entry.path}.html#${entry.heading.data.slug}`;

      return {
        // Orama makes up a time-based id when none is given, which would
        // change the saved index on every build
        id: href,
        title: hierarchicalTitle,
        description: paragraph ? transformNodeToString(paragraph) : undefined,
        href,
        siteSection: headings[0].heading.data.name,
      };
    })
  );

  // The saved index follows insertion order, which depends on the order the
  // generator's input arrives in. Sort without a locale so it is stable on
  // every machine.
  documents.sort((a, b) => {
    if (a.href === b.href) {
      return 0;
    }

    return a.href < b.href ? -1 : 1;
  });

  // As a stream, since a single item is otherwise processed on this thread
  const [index] = await Array.fromAsync(worker.stream(once([documents])));

  return index;
}
