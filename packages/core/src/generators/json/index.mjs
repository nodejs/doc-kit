import { object, string } from '#utils/validation.mjs';

import { SCHEMA_URL } from './constants.mjs';
import { generate, processChunk } from './generate.mjs';

/**
 * This generator turns each API doc into a JSON document
 *
 * @type {import('./types').Generator}
 */
export default {
  name: 'json',

  description:
    'Generates one JSON document per API doc, described by the doc-kit JSON schema',

  dependsOn: '@doc-kit/core/metadata',

  configuration: object({
    schemaURL: string(SCHEMA_URL),
  }),

  markdown: {
    remarkPlugins: [
      '#plugins/type-annotations/remark.mjs',
      'remark-gfm',
      'remark-stringify',
      '...',
    ],
  },

  generate,
  processChunk,
};
