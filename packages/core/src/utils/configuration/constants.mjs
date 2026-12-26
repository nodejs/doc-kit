/**
 * The default number of items each worker task processes.
 */
export const DEFAULT_CHUNK_SIZE = 4;

/**
 * The default directory generators write to when no `output` is configured.
 */
export const DEFAULT_OUTPUT_DIRECTORY = './out';

/**
 * The changelog that lists the released versions.
 */
export const CHANGELOG_URL =
  'https://raw.githubusercontent.com/{repository}/{ref}/CHANGELOG.md';

/**
 * The base URL for viewing a file on GitHub.
 */
export const GITHUB_BLOB_URL = 'https://github.com/{repository}/blob/{ref}/';

/**
 * The base URL for editing a file on GitHub.
 */
export const GITHUB_EDIT_URL = 'https://github.com/{repository}/edit/{ref}';
