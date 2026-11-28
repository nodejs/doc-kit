import { glob } from 'node:fs/promises';
import path from 'node:path';

import { STATE_DIRECTORY } from '../../packages/core/src/incremental/constants.mjs';
import { COMPARISON_FILE } from '../constants.mjs';

export const listOutputFiles = async directory => {
  const entries = glob('**/*', {
    cwd: directory,
    withFileTypes: true,
    exclude: entry =>
      entry.name === COMPARISON_FILE || entry.name === STATE_DIRECTORY,
  });

  return (await Array.fromAsync(entries))
    .filter(entry => entry.isFile())
    .map(entry =>
      path.relative(directory, path.join(entry.parentPath, entry.name))
    )
    .sort();
};
