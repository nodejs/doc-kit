---
'@doc-kit/core': patch
'@doc-kit/generator-react': patch
---

The `html` generator falls back to PostCSS on every platform Lightning CSS has no native bindings for, such as riscv64, and shares that check with `satteri` through `supportsRustTooling()`.
