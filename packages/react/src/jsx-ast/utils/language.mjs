import * as linguist from 'linguist-languages';

const languages = Object.values(linguist);

/**
 * Gets the display name of a language, e.g. `JavaScript` for `js`, or the
 * language itself if it's not a known one.
 *
 * @param {string} language - The name, an alias, or an extension of the language
 * @returns {string}
 */
export const getLanguageDisplayName = language => {
  const key = language.toLowerCase();

  const named = languages.find(
    ({ name, aliases }) => name.toLowerCase() === key || aliases?.includes(key)
  );

  if (named) {
    return named.name;
  }

  const matches = languages.filter(({ extensions }) =>
    extensions?.includes(`.${key}`)
  );

  // Languages can share an extension, which then doesn't tell which one it is
  return matches.length === 1 ? matches[0].name : key;
};
