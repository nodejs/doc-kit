import githubLight from '@pierre/highlights/themes/github-light-default';
import nord from '@pierre/highlights/themes/nord';

// What code in an unknown language is highlighted as
export const FALLBACK_LANGUAGE = 'text';

// What the class name of a code block has before its language
export const LANGUAGE_PREFIX = 'language-';

// A key of a code block's metadata, with its value, if any
export const META_REGEX = /(\w+)(?:=(?:"([^"]+)"|(\S+)))?/g;

// The themes code is shown in, unless configured otherwise. Nord's comments are
// lightened, for enough contrast with the background of code blocks:
// https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html
export const DEFAULT_THEMES = {
  light: githubLight,
  dark: {
    ...nord,
    style: {
      ...nord.style,
      syntax: {
        ...nord.style.syntax,
        comment: { color: '#707e99' },
        'comment.doc': { color: '#707e99' },
      },
    },
  },
};
