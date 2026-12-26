/**
 * The punctuation a type can start with, next to letters and digits:
 *
 * - `_`, `$`: identifiers, as `_Foo` or `$ZodType`
 * - `(`: parenthesized and function types, as `(a: string) => void`
 * - `[`: tuples, as `[string, number]`
 * - `{`: object types, as `{a: string}`
 * - `<`: generic function types, as `<T>(value: T) => T`
 * - `'`, `"`, `` ` ``: string literals, as `'utf8'`
 * - `-`: negative numbers, as `-1`
 * - `&`, `|`: a leading intersection or union, as `| string`
 * - `\`: an escape, as `\[]`
 *
 * @type {Set<string>}
 */
export const TYPE_START_PUNCTUATION = new Set('_$([{<\'"`-&|\\');

/**
 * What Markdown could read in a type, and so is hidden from the parser. `\` and
 * `|` are left, as tables need them
 *
 * @type {Set<string>}
 */
export const MASKED_PUNCTUATION = new Set('!"#$%&\'()*+,-./:;<=>?@[]^_`{}~');

/**
 * Where the private use characters that stand for masked punctuation start
 *
 * @type {number}
 */
export const MASK_OFFSET = 0xe000;

/**
 * A character standing for masked punctuation
 *
 * @type {RegExp}
 */
export const MASKED = /[\ue000-\ue07f]/g;

/**
 * Stands for the `{` of a type. Punctuation too, so `**Type:**{string}` stays
 * bold
 *
 * @type {string}
 */
export const TYPE_OPEN = '\u2e28';

/**
 * Stands for the `}` of a type
 *
 * @type {string}
 */
export const TYPE_CLOSE = '\u2e29';

/**
 * A masked type, capturing what is between its braces
 *
 * @type {RegExp}
 */
export const MASKED_TYPE = /\u2e28([^\u2e28\u2e29]*)\u2e29/;

/**
 * The byte order mark a file may start with
 *
 * @type {RegExp}
 */
export const BYTE_ORDER_MARK = /^\ufeff/;

/**
 * A backslash escape before ASCII punctuation (CommonMark's escapable set), like
 * `{string\[]}` and the mandatory `\|` inside GFM table cells
 *
 * @type {RegExp}
 */
export const CHARACTER_ESCAPE = /\\([!-/:-@[-`{-~])/g;

/**
 * A single union separator, with any surrounding whitespace. Lookarounds
 * exclude `||` (logical OR in default-value prose)
 *
 * @type {RegExp}
 */
export const UNION_SEPARATOR = /(?<!\|)\s*\|\s*(?!\|)/g;
