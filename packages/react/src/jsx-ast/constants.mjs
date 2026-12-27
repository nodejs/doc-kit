import { ELEMENTS, JSX_IMPORTS } from '../html/constants.mjs';

/**
 * UI classes for Node.js API stability levels
 *
 * @see https://nodejs.org/api/documentation.html#stability-index
 */

// Alert level constants — prefer importing from UI library if available
// but not available for now
export const ALERT_LEVELS = {
  DANGER: 'danger',
  WARNING: 'warning',
  INFO: 'info',
  SUCCESS: 'success',
  NEUTRAL: 'neutral',
};

/**
 * Maps GitHub alert keywords (used in `> [!NOTE]`-style blockquotes) to their
 * corresponding AlertBox levels.
 *
 * @see https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#alerts
 */
export const GITHUB_ALERT_TYPES = {
  NOTE: ALERT_LEVELS.NEUTRAL,
  TIP: ALERT_LEVELS.SUCCESS,
  IMPORTANT: ALERT_LEVELS.INFO,
  WARNING: ALERT_LEVELS.WARNING,
  CAUTION: ALERT_LEVELS.DANGER,
};

// Matches a GitHub alert marker (e.g. `[!NOTE]`) at the very start of a
// blockquote, consuming any trailing inline whitespace and the line break
// that separates the marker from the alert's body.
export const ALERT_MARKER = new RegExp(
  `^\\[!(${Object.keys(GITHUB_ALERT_TYPES).join('|')})\\][^\\S\\n]*\\n?`
);

export const STABILITY_LEVELS = [
  ALERT_LEVELS.DANGER, // (0) Deprecated
  ALERT_LEVELS.WARNING, // (1) Experimental
  ALERT_LEVELS.SUCCESS, // (2) Stable
  ALERT_LEVELS.INFO, // (3) Legacy
];

// How deep should the Table of Contents go?
export const TOC_MAX_HEADING_DEPTH = 3;

// 'Type: '.length
export const TYPE_PREFIX_LENGTH = 6;

// Reading speed behind a page's estimated reading time
export const WORDS_PER_MINUTE = 200;

// Hiragana, CJK ideographs and Hangul syllables each read as one word
export const CJK_CHARACTERS = /[\u3040-\u309f\u4e00-\u9fff\uac00-\ud7a3]/gu;

// The metadata of a code block, such as `displayName="npm"`
export const CODE_META = /(\w+)(?:=(?:"([^"]+)"|(\S+)))?/g;

// Turns content without components into HTML
export const OPTIMIZE_STATIC = {
  component: JSX_IMPORTS.StaticMarkup.name,
  prop: 'html',
  ignoreElements: Object.keys(ELEMENTS),
};

/**
 * API lifecycle change labels
 */
export const LIFECYCLE_LABELS = {
  added: 'Added in',
  deprecated: 'Deprecated in',
  removed: 'Removed in',
  introduced_in: 'Introduced in',
};

// TODO(@avivkeller): These should be inherited from @node-core/website-i18n
export const INTERNATIONALIZABLE = {
  sourceCode: 'Source Code: ',
};

/**
 * Abstract Syntax Tree node type constants
 */
export const AST_NODE_TYPES = {
  MDX: {
    /**
     * Text-level JSX element
     *
     * @see https://github.com/syntax-tree/mdast-util-mdx-jsx#mdxjsxtextelement
     */
    JSX_INLINE_ELEMENT: 'mdxJsxTextElement',

    /**
     * Block-level JSX element
     *
     * @see https://github.com/syntax-tree/mdast-util-mdx-jsx#mdxjsxflowelement
     */
    JSX_BLOCK_ELEMENT: 'mdxJsxFlowElement',

    /**
     * JSX attribute
     *
     * @see https://github.com/syntax-tree/mdast-util-mdx-jsx#mdxjsxattribute
     */
    JSX_ATTRIBUTE: 'mdxJsxAttribute',

    /**
     * JSX expression attribute
     *
     * @see https://github.com/syntax-tree/mdast-util-mdx-jsx#mdxjsxattributevalueexpression
     */
    JSX_ATTRIBUTE_EXPRESSION: 'mdxJsxAttributeValueExpression',

    /**
     * ESM `import`/`export` statement embedded in MDX
     *
     * @see https://github.com/syntax-tree/mdast-util-mdxjs-esm#mdxjsesm
     */
    ESM: 'mdxjsEsm',
  },
};

// These positions are explicitly before anything else
export const OVERRIDDEN_POSITIONS = [
  'index', // https://github.com/nodejs/node/blob/main/doc/api/index.md
  'synopsis', // https://github.com/nodejs/node/blob/main/doc/api/synopsis.md
  'documentation', // https://github.com/nodejs/node/blob/main/doc/api/documentation.md
];

// These types are methods, and have signatures we should enumerate
export const TYPES_WITH_METHOD_SIGNATURES = [
  'class',
  'ctor',
  'method',
  'classMethod',
];

// Patterns to map deprecation "Type" text to AlertBox levels.
// Order matters: first match wins.
export const DEPRECATION_TYPE_PATTERNS = [
  { pattern: /^(Documentation|Compilation)/i, level: ALERT_LEVELS.INFO },
  { pattern: /^(Runtime|Application)/i, level: ALERT_LEVELS.WARNING },
];
