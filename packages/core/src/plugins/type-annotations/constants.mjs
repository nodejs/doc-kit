export const BRACES = /[{}]/g;

export const WHITESPACE = /\s+/g;

// A `{` that opens a type: not escaped, nor of a template literal's `${`, and
// followed by what a type can start with. Prose that happens to sit between two
// braces (`U+007B ({), and U+007D (}).`) starts with punctuation no type can
export const TYPE_OPENING =
  /(?<![\\$])\{(?=[ \t\r\n]*[\w$([{<'"`\-&|\\\u0080-\uffff])/g;

// What a line within a block quote starts with
export const LINE_START = /\n[ \t>]+/g;

// A backslash escape before ASCII punctuation (CommonMark's escapable set), like
// `{string\[]}` and the mandatory `\|` inside GFM table cells
export const CHARACTER_ESCAPE = /\\([!-/:-@[-`{-~])/g;

// A single union separator, with any surrounding whitespace. Lookarounds
// exclude `||` (logical OR in default-value prose)
export const UNION_SEPARATOR = /(?<!\|)\s*\|\s*(?!\|)/g;
