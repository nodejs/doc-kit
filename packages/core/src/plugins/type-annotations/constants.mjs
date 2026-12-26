// The punctuation a type can start with, next to letters and digits: `_` and `$`
// of identifiers, what opens a parenthesized, tuple, object, generic, or string
// literal type, the `-` of a negative number, the leading `&` or `|` of an
// intersection or union, and the `\` of an escape
export const TYPE_START_PUNCTUATION = new Set('_$([{<\'"`-&|\\');

// What Markdown could read in a type, and so is hidden from the parser. `\` and
// `|` are left, as tables need them
export const MASKED_PUNCTUATION = new Set('!"#$%&\'()*+,-./:;<=>?@[]^_`{}~');

// The masked punctuation becomes private use characters, at these offsets
export const MASK_OFFSET = 0xe000;

export const MASKED = /[\ue000-\ue07f]/g;

// The braces around a type. Punctuation too, so `**Type:**{string}` stays bold
export const TYPE_OPEN = '\u2e28';

export const TYPE_CLOSE = '\u2e29';

// A type, capturing what is between its braces
export const MASKED_TYPE = /\u2e28([^\u2e28\u2e29]*)\u2e29/;

export const BYTE_ORDER_MARK = /^\ufeff/;

// A backslash escape before ASCII punctuation (CommonMark's escapable set), like
// `{string\[]}` and the mandatory `\|` inside GFM table cells
export const CHARACTER_ESCAPE = /\\([!-/:-@[-`{-~])/g;

// A single union separator, with any surrounding whitespace. Lookarounds
// exclude `||` (logical OR in default-value prose)
export const UNION_SEPARATOR = /(?<!\|)\s*\|\s*(?!\|)/g;
