import { join } from 'node:path';

import getConfig from '@doc-kit/core/utils/configuration/index.mjs';
import { populate } from '@doc-kit/core/utils/configuration/templates.mjs';
import { writeFile } from '@doc-kit/core/utils/file.mjs';
import { getProcessor } from '@doc-kit/core/utils/markdown/processor.mjs';

/**
 * Builds the Markdown of a chunk of pages in a worker thread, each preceded by
 * its URL.
 *
 * @type {import('./types').Generator['processChunk']}
 */
export async function processChunk(pages, itemIndices) {
  const config = getConfig('llms-txt-full');

  return itemIndices.map(index => {
    const entries = pages[index];
    const [{ path, mdx }] = entries;

    const processor = getProcessor('llms-txt-full', { mdx });
    const url = populate(config.pageURL, { ...config, path });

    const markdown = entries
      .map(({ content }) => processor.stringify(content).trim())
      .filter(Boolean)
      .join('\n\n');

    return `---\nurl: ${url}\n---\n${markdown}\n`;
  });
}

/**
 * Generates a llms-full.txt file
 *
 * @type {import('./types').Generator['generate']}
 */
export async function generate(input, worker) {
  const config = getConfig('llms-txt-full');

  const entries = input.filter(({ synthetic }) => !synthetic);
  const pages = Map.groupBy(entries, ({ path }) => path);

  const chunks = await Array.fromAsync(worker.stream([...pages.values()]));
  const full = chunks.flat().join('\n');

  if (config.output) {
    await writeFile(join(config.output, 'llms-full.txt'), full);
  }

  return full;
}
