---
'@doc-kit/core': minor
'@doc-kit/generator-react': patch
'@node-core/doc-kit': patch
---

**BREAKING:** `processChunk` now takes `(items, deps)` instead of `(input, itemIndices, deps)`.

Also removes the unused `Logger()`, `callIfBefore()`, `parseList()`, `extractPattern()` and GitHub Actions log transport, and moves `utils/html-minifier.mjs` to `@doc-kit/generator-react`.
