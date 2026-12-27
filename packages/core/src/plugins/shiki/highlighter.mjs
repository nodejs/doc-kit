import { createRequire } from 'node:module';
import { endianness } from 'node:os';

import createSyntaxHighlighter from '@node-core/rehype-shiki/highlighter';
import { hastToHtml } from 'satteri';
import { isSpecialLang } from 'shiki/core';
import { bundledLanguagesInfo } from 'shiki/langs';
import { bundledThemes } from 'shiki/themes';

import { importFromURL } from '#utils/loaders.mjs';
import { lazy } from '#utils/misc.mjs';

import { DEFAULT_ALIASES, FALLBACK_LANGUAGE } from './constants.mjs';

const require = createRequire(import.meta.url);

/**
 * A language a highlighter highlights.
 *
 * @typedef {Pick<import('shiki').LanguageRegistration, 'name' | 'displayName' | 'aliases'>} Language
 */

/**
 * The options of a highlighter. Its modules are paths relative to the working
 * directory, or URLs.
 *
 * @typedef {Object} ShikiOptions
 * @property {Array<string | import('shiki').LanguageRegistration>} [langs] - More languages: grammars, or modules default-exporting grammars
 * @property {Record<string, string>} [langAlias] - Aliases of languages, e.g. `{ conf: 'ini' }`
 * @property {{ light?: string | import('shiki').ThemeRegistration, dark?: string | import('shiki').ThemeRegistration }} [themes] - The light and dark themes, or only one of them, shown in both color schemes: names of themes Shiki bundles, modules default-exporting themes, or themes
 * @property {Array<string>} [transformers] - Modules default-exporting Shiki transformers, or lists of them
 */

/**
 * A syntax highlighter, creating its Shiki instance on first use.
 *
 * @typedef {Object} SyntaxHighlighter
 * @property {import('shiki').HighlighterCore} shiki - The Shiki instance
 * @property {(languageId?: string) => string} resolveLanguage - Resolves the language code is highlighted as, falling back to plain text for unknown ones
 * @property {(code: string, lang: string, meta?: Record<string, unknown>) => { properties: import('hast').Properties, html: string }} highlightBlock - Highlights code, returning the properties of its `<pre>` and the inner HTML of its `<code>`
 * @property {Array<Language>} langs - The languages it highlights
 */

/**
 * Creates Shiki's regular expression engine: the wasm (Oniguruma) one where
 * it can, the JavaScript one otherwise.
 *
 * @returns {Promise<import('shiki').RegexEngine>}
 */
const createEngine = async () => {
  // riscv64 with sv39 has limited virtual memory space, where creating
  // too many (>20) wasm memory instances fails.
  // https://github.com/nodejs/node/pull/60591
  //
  // The wasm highlighter is currently not compatible with big endian.
  // https://github.com/nodejs/node/pull/62512#issuecomment-4243469950
  if (process.arch !== 'riscv64' && endianness() === 'LE') {
    const { createOnigurumaEngine } = await import('shiki/engine/oniguruma');

    return createOnigurumaEngine(import('shiki/wasm'));
  }

  const { createJavaScriptRegexEngine } =
    await import('shiki/engine/javascript');

  // Not every bundled grammar compiles under the JavaScript engine,
  // so skip the patterns it cannot handle instead of throwing.
  return createJavaScriptRegexEngine({ forgiving: true });
};

// The regular expression engine of this thread, for all its highlighters
let engine;

// The highlighters of the options given, by their JSON
const highlighters = new Map();

// The languages Shiki bundles. Registering a grammar takes time and memory,
// and slows down every highlight after it, so each one is only imported and
// registered once code in it is highlighted (see `resolveLanguage`).
const BUNDLED_LANGUAGES = bundledLanguagesInfo.map(({ id, name, aliases }) => ({
  name: id,
  displayName: name,
  aliases,
}));

// The bundled language each of their names and aliases stands for, as code
// names its language by either
const BUNDLED_NAMES = new Map(
  BUNDLED_LANGUAGES.flatMap(({ name, aliases = [] }) =>
    [name, ...aliases].map(alias => [alias, name])
  )
);

/**
 * Imports a bundled language: its grammar, and those of the languages it
 * embeds, lazily too. Shiki only highlights a language embedded lazily (a
 * fenced code block in Markdown) once it is registered, so registering it
 * later would make code highlight differently depending on what was
 * highlighted before it.
 *
 * For the same reason, a grammar injecting into others' (`ts-tags`', into
 * JavaScript's tagged templates) only injects into the language it was
 * imported for: Shiki only applies an injection to the grammars it creates
 * after it. A language given in `langs` keeps its injections.
 *
 * @param {string} name - A name or alias of the language
 * @returns {Array<import('shiki').LanguageRegistration>}
 */
const importBundledLanguage = name => {
  const id = BUNDLED_NAMES.get(name);
  const langs = new Map();
  const pending = [id];

  while (pending.length > 0) {
    const grammars = require(`shiki/langs/${pending.pop()}.mjs`).default;

    for (const lang of grammars) {
      if (langs.has(lang.name)) {
        continue;
      }

      langs.set(lang.name, lang);

      const { embeddedLangs = [], embeddedLangsLazy = [] } = lang;

      for (const embedded of [...embeddedLangs, ...embeddedLangsLazy]) {
        if (BUNDLED_NAMES.has(embedded)) {
          pending.push(BUNDLED_NAMES.get(embedded));
        }
      }
    }
  }

  const { scopeName } = langs.get(id);

  return [...langs.values()].map(lang =>
    lang.injectTo ? { ...lang, injectTo: [scopeName] } : lang
  );
};

/**
 * Adds the bundled languages that languages embed, which Shiki registers
 * along with them.
 *
 * @param {Array<import('shiki').LanguageRegistration>} langs - The languages
 * @returns {Array<import('shiki').LanguageRegistration>}
 */
const withEmbeddedLanguages = langs => {
  const names = new Set(langs.map(({ name }) => name));

  const embedded = langs
    .flatMap(({ embeddedLangs = [], embeddedLangsLazy = [] }) => [
      ...embeddedLangs,
      ...embeddedLangsLazy,
    ])
    .filter(name => !names.has(name) && BUNDLED_NAMES.has(name))
    .flatMap(importBundledLanguage);

  return [...embedded, ...langs];
};

/**
 * Imports a list of options, each given as it is, or as a module (a path
 * relative to the working directory, or a URL) default-exporting it, or a list
 * of them.
 *
 * @template T
 * @param {Array<string | T>} options - The options
 * @returns {Promise<Array<T>>}
 */
const importList = async options => {
  const imports = options.map(option =>
    typeof option === 'string' ? importFromURL(option) : option
  );

  const imported = await Promise.all(imports);

  return imported.flat();
};

/**
 * Imports a theme: the name of one Shiki bundles, a module default-exporting
 * one, or the theme itself. Shiki tells themes apart by their name, so a theme
 * without one is named after its color scheme.
 *
 * @param {string | import('shiki').ThemeRegistration} theme - The theme
 * @param {'light' | 'dark'} scheme - Its color scheme
 * @returns {Promise<import('shiki').ThemeRegistration>}
 */
const importTheme = async (theme, scheme) => {
  let imported = theme;

  if (typeof theme === 'string') {
    if (theme in bundledThemes) {
      const { default: bundledTheme } = await bundledThemes[theme]();

      imported = bundledTheme;
    } else {
      imported = await importFromURL(theme);
    }
  }

  return { name: `custom-${scheme}`, ...imported };
};

/**
 * Imports the options of a highlighter, and creates it.
 *
 * @param {ShikiOptions} options - The options
 * @returns {Promise<SyntaxHighlighter>}
 */
const importHighlighter = async ({
  langs = [],
  langAlias = {},
  themes,
  transformers = [],
}) => {
  engine ??= createEngine();

  const [regexEngine, importedLangs, importedTransformers] = await Promise.all([
    engine,
    importList(langs),
    importList(transformers),
  ]);

  const coreOptions = {
    engine: regexEngine,
    // The bundled languages are registered as code uses them
    langs: withEmbeddedLanguages(importedLangs),
  };

  // Resolved here, as Shiki replaces an alias with a grammar's own as it
  // registers. Keyed in lowercase, as they're matched in any case
  const aliases = new Map(
    Object.entries(langAlias).map(([from, to]) => [from.toLowerCase(), to])
  );

  // Without themes of its own, the highlighter has a default light and dark one
  if (themes) {
    const schemes = ['light', 'dark'].filter(scheme => themes[scheme]);

    // The first theme gives the base colors, so one alone, of either scheme,
    // is shown in both
    coreOptions.themes = await Promise.all(
      schemes.map(scheme => importTheme(themes[scheme], scheme))
    );
  }

  /**
   * Creates the Shiki instance, on first use, and the options it highlights
   * with.
   */
  const load = lazy(() => {
    const { shiki } = createSyntaxHighlighter({ coreOptions });

    // The themes are given by name: Shiki keeps the themes it loaded parsed,
    // but parses a theme object it's given again for every highlight
    const [light, dark] =
      coreOptions.themes?.map(theme => theme.name) ?? shiki.getLoadedThemes();

    const highlightOptions = {
      themes: { light, dark },
      defaultColor: 'light',
      transformers: importedTransformers,
    };

    return { shiki, highlightOptions };
  });

  /**
   * Follows the configured aliases from a language, each once, so circular ones
   * end. Without one, it takes the default alias, if any.
   *
   * @param {string} languageId
   * @returns {string}
   */
  const followAliases = languageId => {
    const followed = new Set();

    let language = languageId;
    let key = language.toLowerCase();

    while (aliases.has(key) && !followed.has(key)) {
      followed.add(key);
      language = aliases.get(key);
      key = language.toLowerCase();
    }

    if (followed.size === 0) {
      return DEFAULT_ALIASES.get(key) ?? language;
    }

    return language;
  };

  /**
   * Resolves the language code is highlighted as, through the aliases, falling
   * back to plain text for unknown ones. A bundled language is registered the
   * first time it's resolved.
   *
   * @param {string} [languageId]
   * @returns {string}
   */
  const resolveLanguage = languageId => {
    if (!languageId) {
      return FALLBACK_LANGUAGE;
    }

    const language = followAliases(languageId);
    const instance = load().shiki;
    const loaded = instance.getLoadedLanguages();

    // Shiki has bundled languages' names and aliases in lowercase
    for (const name of [language, language.toLowerCase()]) {
      if (isSpecialLang(name) || loaded.includes(name)) {
        return name;
      }
    }

    const name = language.toLowerCase();

    if (!BUNDLED_NAMES.has(name)) {
      return FALLBACK_LANGUAGE;
    }

    instance.loadLanguageSync(importBundledLanguage(name));

    return name;
  };

  /**
   * Highlights a code block.
   *
   * @type {SyntaxHighlighter['highlightBlock']}
   */
  const highlightBlock = (code, lang, meta = {}) => {
    const { shiki, highlightOptions } = load();

    const { children } = shiki.codeToHast(code, {
      lang: resolveLanguage(lang),
      ...highlightOptions,
      meta,
    });

    // Shiki wraps the highlighted code in a <pre> and a <code>
    const [pre] = children;
    const [{ children: tokens }] = pre.children;

    return { properties: pre.properties, html: hastToHtml(tokens) };
  };

  return {
    langs: [...BUNDLED_LANGUAGES, ...importedLangs],

    /**
     * The Shiki instance.
     */
    get shiki() {
      return load().shiki;
    },

    resolveLanguage,
    highlightBlock,
  };
};

/**
 * Creates a highlighter of every language Shiki bundles. The same options give
 * the same highlighter.
 *
 * @param {ShikiOptions} [options] - The options
 * @returns {Promise<SyntaxHighlighter>}
 */
export const createHighlighter = (options = {}) => {
  const key = JSON.stringify(options);

  if (!highlighters.has(key)) {
    highlighters.set(key, importHighlighter(options));
  }

  return highlighters.get(key);
};
