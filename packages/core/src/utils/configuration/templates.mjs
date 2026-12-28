/**
 * Populate a template string based on a configuration
 * @param {string} template The template string
 * @param {import("./types").GlobalConfiguration} config The configuration
 * @returns {string} the populated string
 */
export const populate = (template, config) =>
  template.replace(
    /\{(\w+)(?:\|(\w+))?\}/g,
    (match, path, fallback) => config[path] ?? fallback ?? match
  );
