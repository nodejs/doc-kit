---
'@doc-kit/core': minor
'@doc-kit/typedoc': patch
---

**BREAKING:** `generators/metadata/utils/slugger.mjs` is removed, use `github-slugger` instead. Headings such as `Node JS` get GitHub's anchor (`node-js`).

- Every stability index links to its explanation, not only the first of each file.
- Text around a reference such as `open(2)` keeps its spacing.
- Headings in block quotes and list items no longer start a section.
- Reference-style images and links to `.mdx` pages are resolved.
- Union types no longer split table cells in the `json` output, and dots in file names are kept (`api.A.json`).
