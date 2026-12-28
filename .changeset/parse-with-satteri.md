---
'@doc-kit/generator-react': minor
'@doc-kit/core': minor
---

Markdown and MDX are parsed and compiled with `satteri` instead of unified, which makes builds about 30% faster. Platforms it has no native binary for use its WASM build.

In MDX, a component on a line of its own is no longer wrapped in a paragraph. Adjacent code blocks written in HTML no longer become tabs.
