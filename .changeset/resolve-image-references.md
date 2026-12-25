---
'@doc-kit/core': patch
---

Resolve reference-style Markdown images (`![alt][ref]`) into `image` nodes before reference definitions are removed from the AST, preserving `url`, `alt`, and optional `title`.
