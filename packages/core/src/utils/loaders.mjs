import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Converts a value to a parsed URL object.
 *
 * @param {string|URL} url - The URL string or URL object to parse
 * @returns {URL|null} The parsed URL object, or null if parsing fails
 */
export const toParsedURL = url => (url instanceof URL ? url : URL.parse(url));

/**
 * Loads content from a URL or file path
 * @param {string|URL} url The URL or file path to load
 * @returns {Promise<string>} The content as a string
 */
export const loadFromURL = async url => {
  const parsedUrl = toParsedURL(url);

  if (!parsedUrl || parsedUrl.protocol === 'file:') {
    // Load from file system
    return readFile(parsedUrl ?? url, 'utf-8');
  } else {
    // Load from network
    const response = await fetch(parsedUrl);
    return response.text();
  }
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

  let target = toParsedURL(url);

  // An absolute Windows path parses as a URL with its drive letter as the
  // protocol, so check for one first
  if (typeof url === 'string' && isAbsolute(url)) {
    target = pathToFileURL(url);
  } else if (!target) {
    target = pathToFileURL(join(process.cwd(), String(url)));
  }

  const imported = await import(target, options);

  return imported.default ?? imported;
};
