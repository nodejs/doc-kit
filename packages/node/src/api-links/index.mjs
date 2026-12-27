import { GITHUB_BLOB_URL } from '@doc-kit/core/utils/configuration/constants.mjs';
import { object, string } from '@doc-kit/core/utils/validation.mjs';

import { generate } from './generate.mjs';

/**
 * This generator is responsible for mapping publicly accessible functions in
 * Node.js to their source locations in the Node.js repository.
 *
 * This is a top-level generator. It takes in the raw AST tree of the JavaScript
 * source files. It outputs a `apilinks.json` file into the specified output
 * directory.
 *
 * @type {import('./types').Generator}
 */
export default {
  name: 'api-links',

  description:
    'Creates a mapping of publicly accessible functions to their source locations in the Node.js repository.',

  // Unlike the rest of the generators, this utilizes Javascript sources being
  // passed into the input field rather than Markdown.
  dependsOn: '@doc-kit/core/ast-js',

  configuration: object({
    sourceURL: string(`${GITHUB_BLOB_URL}lib/{fileName}`),
  }),

  generate,
};
