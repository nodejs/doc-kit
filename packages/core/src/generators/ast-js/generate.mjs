import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

import { parse } from 'acorn';

import { validateFiles } from '#generators/validation.mjs';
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
    const value = await readFile(path, 'utf8');

    const program = parse(value, {
      allowReturnOutsideFunction: true,
      ecmaVersion: 'latest',
      locations: true,
    });

    program.path = path;

    results.push(program);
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

  validateFiles(files, `JavaScript input "${config.input.join(', ')}"`);

  // Parse the JavaScript sources into ASTs in parallel using worker threads
  yield* worker.stream(files);
}
