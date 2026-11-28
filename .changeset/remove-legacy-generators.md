---
'@doc-kit/core': minor
'@doc-kit/cli': patch
'@node-core/doc-kit-legacy': major
---

Remove the `legacy-html` and `legacy-html-all` generators, now that Node.js builds its API docs with the redesigned `html` generator. The `shiki.config.mjs` export of `@doc-kit/core` and the `coerceSemVer()` and `getCompatibleVersions()` helpers of its `utils/generators.mjs`, which only they used, are removed too
