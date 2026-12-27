import { cp } from 'node:fs/promises';
import { join, basename } from 'node:path';

/**
 * Copies static directories/files defined in `pathsToCopy` to the output directory.
 * Those that don't exist are skipped, as the default ones are optional.
 * @param {import('../types').ResolvedWebConfiguration} config
 */
export async function copyStaticAssets({ output, pathsToCopy }) {
  for (const item of pathsToCopy ?? []) {
    if (!item) {
      continue;
    }

    const copyTasks =
      typeof item === 'string'
        ? [{ src: item, dest: join(output, basename(item)) }]
        : Object.entries(item).map(([src, dest]) => ({
            src,
            dest: join(output, dest.replace(/^[/\\]+/, '')),
          }));

    for (const { src, dest } of copyTasks) {
      try {
        await cp(src, dest, { recursive: true, force: true });
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw error;
        }
      }
    }
  }
}
