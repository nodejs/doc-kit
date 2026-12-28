import * as v from 'valibot';

import {
  array,
  createValidator,
  record,
  strictObject,
  stringOr,
} from '#utils/validation.mjs';

/** @type {import('valibot').GenericSchema<import('shiki').LanguageRegistration>} */
const language = v.looseObject({ name: v.string(), scopeName: v.string() });

/** @type {import('valibot').GenericSchema<import('shiki').ShikiTransformer>} */
const transformer = v.looseObject({});

/** @type {import('valibot').GenericSchema<import('shiki').ThemeRegistration>} */
const theme = v.looseObject({});

// The options of the Shiki plugin. Its modules are paths relative to the
// working directory, or URLs.
export const shikiSchema = strictObject({
  // More languages: grammars, or modules default-exporting grammars
  langs: array(stringOr(language)),

  // Aliases of languages, e.g. `{ conf: 'ini' }`
  langAlias: record(v.string()),

  // The light and dark themes, or only one of them, shown in both color
  // schemes: names of themes Shiki bundles, modules default-exporting themes,
  // or themes
  themes: strictObject({
    light: v.optional(stringOr(theme)),
    dark: v.optional(stringOr(theme)),
  }),

  // Shiki transformers, or modules default-exporting them or lists of them
  transformers: array(stringOr(transformer)),
});

export const validateOptions = createValidator(shikiSchema);
