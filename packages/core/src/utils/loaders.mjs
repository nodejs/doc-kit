import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, isAbsolute, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { InputError } from './validation.mjs';

/**
 * Converts a URL or file path to a URL
 *
 * @param {string|URL} location - The URL, or the path of a file
 * @returns {URL}
 */
export const toURL = location =>
  // An absolute Windows path parses as a URL with its drive letter as the
  // protocol, so check for one first
  isAbsolute(String(location))
    ? pathToFileURL(location)
    : (URL.parse(location) ?? pathToFileURL(location));

/**
 * Loads content from a URL or file path
 * @param {string|URL} location The URL or file path to load
 * @returns {Promise<string>} The content as a string
 */
export const loadFromURL = async location => {
  const url = toURL(location);

  if (url.protocol === 'file:') {
    return readFile(url, 'utf8');
  }

  const response = await fetch(url);

  if (!response.ok) {
    throw new InputError(`Failed to download ${url}: ${response.status}`);
  }

  return response.text();
};

/**
 * Resolves an import specifier into a `file:` URL: relative paths resolve
 * against the file it appears in, anything else as a package import
 * specifier (e.g. `@node-core/doc-kit/config`).
 *
 * @param {string} specifier - A path, a package specifier, or a `file:` URL
 * @param {string} filePath - The file it appears in
 * @returns {string} A `file:` URL to import
 */
export const resolveSpecifier = (specifier, filePath) => {
  if (specifier.startsWith('file:')) {
    return specifier;
  }

  if (specifier.startsWith('.') || isAbsolute(specifier)) {
    return pathToFileURL(resolve(dirname(filePath), specifier)).href;
  }

  return pathToFileURL(createRequire(filePath).resolve(specifier)).href;
};

/**
 * Imports a module the user named.
 *
 * @param {string} specifier - A URL, or a package specifier
 * @returns {Promise<any>} The imported module
 */
export const importModule = specifier => {
  const options =
    extname(specifier) === '.json' ? { with: { type: 'json' } } : {};

  return import(specifier, options);
};

/**
 * Imports the default export of a module, or all of them without one.
 *
 * @param {string|URL} location - The URL or path of the module
 * @returns {Promise<any>}
 */
export const importFromURL = async location => {
  const imported = await importModule(toURL(location).href);

  return imported.default ?? imported;
};
