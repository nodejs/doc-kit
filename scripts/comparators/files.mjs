import { glob } from 'node:fs/promises';
import { join, relative } from 'node:path';

import { COMPARISON_FILE } from '../constants.mjs';

export const listOutputFiles = async directory => {
  const entries = await Array.fromAsync(
    glob('**/*', {
      cwd: directory,
      withFileTypes: true,
      exclude: entry => entry.name === COMPARISON_FILE,
    })
  );

  return entries
    .filter(entry => entry.isFile())
    .map(entry => relative(directory, join(entry.parentPath, entry.name)))
    .sort();
};
