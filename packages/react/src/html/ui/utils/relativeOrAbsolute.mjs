import { relative } from '@doc-kit/core/utils/url.mjs';

import { useAbsoluteURLs, baseURL } from '#theme/config';

/**
 * Returns an absolute URL (based on baseURL) or a relative URL,
 * depending on the useAbsoluteURLs configuration option.
 *
 * @param {string} to - Target path (e.g., '/fs', '/orama-db.json')
 * @param {string} from - Current page path (e.g., '/api/fs')
 * @returns {string}
 */
export const relativeOrAbsolute = (to, from) => {
  if (useAbsoluteURLs) {
    return new URL(`.${to}`, baseURL.replace(/\/?$/, '/')).href;
  }

  // Hosts serve `404.html` at any missing URL, so its links start at the root,
  // as its assets do
  return from === '/404' && to.startsWith('/') ? to : relative(to, from);
};
