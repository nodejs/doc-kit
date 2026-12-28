import { object, string } from '@doc-kit/core/utils/validation.mjs';

import { generate } from './generate.mjs';

/**
 * This generator generates a sitemap.xml file for search engine optimization
 *
 * @type {import('./types').Generator}
 */
export default {
  name: 'sitemap',

  description: 'Generates a sitemap.xml file for search engine optimization',

  dependsOn: '@doc-kit/core/metadata',

  configuration: object({
    indexURL: string('{baseURL}/'),
    pageURL: string('{baseURL}{path}.html'),
  }),

  generate,
};
