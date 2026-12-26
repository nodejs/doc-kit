import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

import { parse } from 'acorn';

import getConfig from '#utils/configuration/index.mjs';
import { findFiles } from '#utils/glob.mjs';

/**
 * Process a chunk of JavaScript files in a worker thread.
 * Parses JS source files into AST representations.
 *
 * @type {import('./types').Generator['processChunk']}
 */
export async function processChunk(filePaths) {
  const results = [];

  for (const path of filePaths) {
    const value = await readFile(path, 'utf-8');

    const parsed = parse(value, {
      allowReturnOutsideFunction: true,
      ecmaVersion: 'latest',
      locations: true,
    });

    parsed.path = path;

    results.push(parsed);
  }

  return results;
}

/**
 * Generates a JavaScript AST from the input files.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function* generate(_, worker) {
  const config = getConfig('ast-js');

  const files = findFiles(config.input, { ignore: config.ignore })
    .filter(p => extname(p) === '.js')
    .sort();

  // Parse the JavaScript sources into ASTs in parallel using worker threads
  yield* worker.stream(files);
}
