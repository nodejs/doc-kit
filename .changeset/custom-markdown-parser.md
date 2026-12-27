---
'@doc-kit/generator-react': minor
'@doc-kit/core': minor
---

**Breaking:** `parser` replaces `markdown`, and its `remarkPlugins`, `rehypePlugins`, and `recmaPlugins`. It takes options for satteri (`features`, `mdastPlugins`, and `hastPlugins`), or a module that exports a function returning the mdast tree of a document, which can run remark plugins.

`jsx-ast.shiki` replaces the options of the Shiki plugin.

For generators, `stringify` and `createHighlighter` replace the `markdown` key, `getProcessor`, and `getHighlighter`.
