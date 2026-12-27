import { join } from 'node:path';

import { object, string } from '@doc-kit/core/utils/validation.mjs';

import { generate } from './generate.mjs';

/**
 * This generator generates a man page version of the CLI.md file.
 * See https://man.openbsd.org/mdoc.7 for the formatting.
 *
 * @type {import('./types').Generator}
 */
export default {
  name: 'man-page',

  description: 'Generates the Node.js man-page.',

  dependsOn: '@doc-kit/core/metadata',

  configuration: object({
    fileName: string('node.1'),
    cliOptionsHeaderSlug: string('options'),
    envVarsHeaderSlug: string('environment-variables-1'),
    templatePath: string(join(import.meta.dirname, 'template.1')),
  }),

  generate,
};
