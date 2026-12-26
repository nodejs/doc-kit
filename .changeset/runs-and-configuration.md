---
'@doc-kit/core': patch
---

Fix how runs are configured, started and stopped:

- A failed run stops its workers and reports the original error.
- Each `runGenerators()` call starts afresh.
- A file matched by several `input` patterns is read once, and `input` and `ignore` can be a single pattern.
- `threads` and `chunkSize` values that aren't whole numbers are rejected.
