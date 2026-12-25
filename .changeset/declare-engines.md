---
'@doc-kit/cli': patch
'@doc-kit/core': patch
'@doc-kit/generator-react': patch
'@doc-kit/typedoc': patch
'@node-core/doc-kit': patch
---

Declare the Node.js versions the packages run on, `^22.18.0 || >=24.0.0`, in `engines`, so that installing on an older one warns instead of failing at run time.
