---
'@doc-kit/core': minor
---

Markdown is parsed with `satteri`, a parser written in Rust, which makes builds faster. Platforms it has no native binary for use its WASM build. micromark still parses MDX.

satteri doesn't know the syntax that remark plugins add, such as that of `remark-math`. With such a plugin, install `remark-parse` and set `markdown.parser` to `'remark-parse'`.
