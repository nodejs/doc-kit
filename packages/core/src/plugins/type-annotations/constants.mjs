// The punctuation a type can start with, next to letters and digits: `_` and `$`
// of identifiers, what opens a parenthesized, tuple, object, generic, or string
// literal type, the `-` of a negative number, the leading `&` or `|` of an
// intersection or union, and the `\` of an escape
export const TYPE_START_PUNCTUATION = new Set('_$([{<\'"`-&|\\');

export const WHITESPACE = /\s+/g;

// A backslash escape before ASCII punctuation (CommonMark's escapable set), like
// `{string\[]}` and the mandatory `\|` inside GFM table cells
export const CHARACTER_ESCAPE = /\\([!-/:-@[-`{-~])/g;

// A single union separator, with any surrounding whitespace. Lookarounds
// exclude `||` (logical OR in default-value prose)
export const UNION_SEPARATOR = /(?<!\|)\s*\|\s*(?!\|)/g;
