import { cp } from 'node:fs/promises';
import { join, basename } from 'node:path';

import logger from '@doc-kit/core/logger/index.mjs';

/**
 * Lists the static directories/files defined in `pathsToCopy`, with where each
 * goes in the output directory.
 *
 * @param {import('../types').Configuration} config
 * @returns {Array<{ src: string, dest: string }>}
 */
export const listStaticAssets = ({ output, pathsToCopy }) => {
  if (!Array.isArray(pathsToCopy)) {
    return [];
  }

  return pathsToCopy.filter(Boolean).flatMap(item =>
    typeof item === 'string'
      ? [{ src: item, dest: join(output, basename(item)) }]
      : Object.entries(item).map(([src, dest]) => ({
          src,
          dest: join(output, dest.replace(/^[/\\]+/, '')),
        }))
  );
};

/**
 * Copies static directories/files defined in `pathsToCopy` to the output directory.
 * @param {import('../types').Configuration} config
 */
export async function copyStaticAssets(config) {
  for (const { src, dest } of listStaticAssets(config)) {
    try {
      await cp(src, dest, { recursive: true, force: true });
    } catch (err) {
      if (err.code !== 'ENOENT') {
        logger.error(
          `[html-generator] Failed to copy asset from ${src} to ${dest}: ${err.message}`
        );
      }
    }
  }
}
