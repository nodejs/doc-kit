---
'@doc-kit/core': minor
'@doc-kit/generator-react': minor
---

Highlight code with [Highlights](https://diffs.com/docs#highlights) instead of Shiki, which is more than 10 times faster. Some code is colored differently, shell commands most of all. To migrate:

- The plugin is now `@doc-kit/core/plugins/highlight/rehype.mjs`, and `getHighlighter` is in `@doc-kit/core/plugins/highlight/highlighter.mjs`
- `langs` takes lexers built with `@pierre/wat-tools` rather than TextMate grammars, and `themes` takes Zed themes rather than VS Code ones. Both take only the objects, not names or paths: import them in your configuration file
- `langAlias` is gone: add a lexer with other `aliases` to `langs` instead
- `transformers` is gone: use a rehype plugin instead
- Highlighters no longer have `shiki` and `langs`, and `highlightToHast` and `highlightToHtml` no longer take `meta`. `highlightToHast` returns the `<pre>` element
- In CSS, `.shiki` is now `.highlights`, and colors are `light-dark()` values, following `color-scheme`, rather than `--shiki-dark` variables
- `#theme/config` no longer exports `languageDisplayNameMap`: `CodeBox` is given the display name of its language as `language`
