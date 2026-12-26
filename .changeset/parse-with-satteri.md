---
'@doc-kit/core': minor
---

Markdown is parsed with `satteri`, a parser written in Rust, which makes builds faster. Platforms it has no native binary for use its WASM build. micromark still parses MDX.

satteri doesn't read the syntax that remark plugins add. Turn on its features for it, such as `math` for `remark-math` and `directive` for `remark-directive`, or, for syntax it has no feature for, install `remark-parse` and set `markdown.parser` to `'remark-parse'`.
