---
'@doc-kit/core': minor
---

Markdown is parsed with `satteri`, a parser written in Rust, which makes builds faster. Platforms it has no native binary for use its WASM build. micromark still parses MDX, and everything with remark plugins configured.

Type annotations are now found in the parsed tree, with either parser, rather than by a micromark extension. A type that overlaps other Markdown (`**{string** | Buffer}`), or a URL in braces, stays text.
