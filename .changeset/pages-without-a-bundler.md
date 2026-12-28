---
'@doc-kit/generator-react': minor
---

**Breaking:** Bundler adapters no longer have a `compile` method, as `satteri` compiles the pages.

Section pages show the footnotes they reference, which were links to nowhere, and those of composed pages no longer share ids.

The built-in `FunctionSignature` component is now `Signature`, with its parameters as `SignatureItem` children instead of an `items` prop.
