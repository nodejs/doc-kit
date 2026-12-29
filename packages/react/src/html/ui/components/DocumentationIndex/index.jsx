import Badge from '@node-core/ui-components/Common/Badge';

import { documentationIndex } from '#theme/config';

import { relativeOrAbsolute } from '../../utils/relativeOrAbsolute.mjs';
import { STABILITY_KINDS, STABILITY_LABELS } from '../constants.mjs';
import styles from './index.module.css';

/**
 * @typedef {Object} DocumentationIndexEntry
 * @property {string} api - The document's API name
 * @property {string} path - The document's path, linked from the site's root
 * @property {string} name - Human-readable name from the document's heading,
 * rendered to HTML at build time
 * @property {string} [index] - Stability index (e.g. `'2'` or `'1.1'`), absent
 * on documents that carry stability only on their individual sections
 * @property {string} [description] - The document's `llm_description`, or its
 * first paragraph, rendered to HTML at build time
 */

/**
 * @param {DocumentationIndexEntry} props
 */
const IndexEntry = ({ path, name, index, description }) => {
  const level = parseInt(index, 10);
  const label = STABILITY_LABELS[level] ?? index;

  return (
    <a className={styles.entry} href={`${relativeOrAbsolute(path, '/')}.html`}>
      <span className={styles.title}>
        <span
          className={styles.name}
          // Rendered from the document's own markdown at build time
          dangerouslySetInnerHTML={{ __html: name }}
        />

        {index !== undefined && (
          <Badge
            size="small"
            kind={STABILITY_KINDS[level] ?? 'neutral'}
            aria-label={`Stability: ${index}`}
          >
            {label}
          </Badge>
        )}
      </span>

      {description && (
        <span
          className={styles.summary}
          // Rendered from the document's own markdown at build time
          dangerouslySetInnerHTML={{ __html: description }}
        />
      )}
    </a>
  );
};

export default () => (
  <nav className={styles.documentationIndex} aria-label="Documentation index">
    {documentationIndex.map(entry => (
      <IndexEntry key={entry.api} {...entry} />
    ))}
  </nav>
);
