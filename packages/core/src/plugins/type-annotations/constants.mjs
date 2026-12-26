// The nodes that hold text, and so types
export const INLINE_CONTAINERS = [
  'paragraph',
  'heading',
  'tableCell',
  'leafDirective',
];

// The punctuation a type can start with, next to letters and digits: `_foo`,
// `$foo`, `(a) => b`, `[a, b]`, `{a: b}`, `<T>() => T`, `'a'`, `-1`, `| a`, `\[]`
export const TYPE_START_PUNCTUATION = new Set('_$([{<\'"`-&|\\');

// Escapes, and what opens the expression of a template literal
export const INERT_PAIRS = new Set(['\\\\', '\\{', '${']);

// What is hidden from the parser in a line of a type: all but the spaces between
// its words, as those at its end can break the line
export const VISIBLE = /[!-~]| (?=\s*$)/g;

// Added to a hidden character's code, making it a private use character
export const MASK_OFFSET = 0xe000;

// What is between the braces of a type, once hidden
export const MASKED = /[\ue000-\ue07f]/g;

// Stand for the braces of a type. Punctuation too, so `**Type:**{a}` stays bold
export const TYPE_OPEN = '\u2e28';
export const TYPE_CLOSE = '\u2e29';

// A hidden type, capturing what is between its braces. With visible characters
// in them, the brackets are the document's own
export const MASKED_TYPE = /\u2e28([^!-~\u2e28\u2e29]+)\u2e29/g;

export const BYTE_ORDER_MARK = /^\ufeff/;

// A backslash escape before ASCII punctuation (CommonMark's escapable set), like
// `{string\[]}` and the mandatory `\|` inside GFM table cells
export const CHARACTER_ESCAPE = /\\([!-/:-@[-`{-~])/g;

// A single union separator, with any surrounding whitespace. Lookarounds
// exclude `||` (logical OR in default-value prose)
export const UNION_SEPARATOR = /(?<!\|)\s*\|\s*(?!\|)/g;
