import yaml from 'yaml';

import { isPlainObject } from '#utils/misc.mjs';
import { QUERIES } from '#utils/queries/constants.mjs';

/**
 * Reads the metadata of an HTML comment: the properties of a `<!-- YAML`
 * block, the one of a `<!--key=value-->` directive, or a tag for any other
 *
 * @param {string} comment The comment, from `<!--` to `-->`
 * @returns {Record<string, unknown>} The properties, not validated yet
 */
export const parseMetadataComment = comment => {
  const [, block, line = ''] = QUERIES.yamlInnerContent.exec(comment);

  if (block !== undefined) {
    const properties = yaml.parse(block);

    return isPlainObject(properties) ? properties : {};
  }

  const text = line.trim();
  // Not read as YAML, since the value may hold `: ` or `=`
  const [, key, value] = text.match(/^([\w-]+)=(.*)$/) ?? [];

  if (key) {
    return { [key]: value };
  }

  return text ? { tags: [text] } : {};
};
