---
'@doc-kit/core': patch
'@doc-kit/generator-react': patch
---

Builds are faster: worker tasks take 4 files at a time instead of 10 (`chunkSize`), so a stage no longer waits on one large task.
