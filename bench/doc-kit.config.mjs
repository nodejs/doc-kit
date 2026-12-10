import { join } from 'node:path';

const SHOWCASE = join(import.meta.dirname, '..', 'docs', 'showcase');

export default {
  target: [
    'json',
    'json-simple',
    'legacy-json',
    'legacy-html',
    'html',
    'llms-txt',
    'orama-db',
    'man-page',
    'addon-verify',
    'api-links',
  ],

  global: {
    input: [join(SHOWCASE, '*.md')],
    index: join(SHOWCASE, 'index.md'),
  },

  'ast-js': {
    input: [join(SHOWCASE, '*.js')],
  },

  'man-page': {
    envVarsHeaderSlug: 'environment-variables',
  },
};
