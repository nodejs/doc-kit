import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, isAbsolute, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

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
    throw new Error(`Could not download ${url}: ${response.status}`);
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
 * Dynamically imports a module from a URL, using JSON import assertion if applicable.
 *
 * @param {string|URL} url - The URL of the module to import
 * @returns {Promise<any>} The imported module
 */
export const importFromURL = async url => {
  const options =
    extname(String(url)) === '.json' ? { with: { type: 'json' } } : {};

  const imported = await import(toURL(url), options);

  return imported.default ?? imported;
};

/**
 * Imports a list of options, each given as it is, or as a module (a path
 * relative to the working directory, or a URL) default-exporting it, or a list
 * of them.
 *
 * @template T
 * @param {Array<string | T>} [options] - The options
 * @returns {Promise<Array<T>>}
 */
export const importList = async (options = []) => {
  const imports = options.map(option =>
    typeof option === 'string' ? importFromURL(option) : option
  );

  const imported = await Promise.all(imports);

  return imported.flat();
};
