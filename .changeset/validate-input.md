---
'@doc-kit/core': minor
'@doc-kit/cli': minor
'@doc-kit/generator-react': minor
'@node-core/doc-kit': minor
'@doc-kit/typedoc': patch
---

Wrong values are now reported the same way everywhere, with what is wrong and where, instead of failing somewhere inside doc-kit: the configuration, presets, command-line options, generators, plugins, the type map, and page metadata. A run whose `input` matches no files fails.

Some values that were accepted are now errors: a `repository` that isn't `owner/name`, a `baseURL` that isn't a full URL, an entry of a page's `changes` without a `version`, and a path of `pathsToCopy` that exists but can't be copied.

An entry with several metadata comments merges their lists correctly. An entry of `changes` without a `description` no longer breaks its page.

Configuration files have a type of their own, `UserConfiguration`.

**BREAKING:** For custom generators:

- `configuration`, a [Valibot](https://valibot.dev/) schema holding the options and their defaults, replaces `defaultConfiguration`.
- `hasParallelProcessor` is gone: a generator with a `processChunk` gets a worker.
- `GeneratorMetadata` no longer takes the type of the options, which is inferred from `configuration`.
