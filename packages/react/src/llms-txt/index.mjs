import { join } from 'node:path';

import { object, string } from '@doc-kit/core/utils/validation.mjs';

import { PAGE_URL } from './constants.mjs';
import { generate } from './generate.mjs';

/**
 * This generator generates a llms.txt file to provide information to LLMs at
 * inference time
 *
 * @type {import('./types').Generator}
 */
export default {
  name: 'llms-txt',

  description:
    'Generates a llms.txt file to provide information to LLMs at inference time',

  dependsOn: '@doc-kit/core/metadata',

  configuration: object({
    templatePath: string(join(import.meta.dirname, 'template.txt')),
    pageURL: string(PAGE_URL),
  }),

  generate,
};
