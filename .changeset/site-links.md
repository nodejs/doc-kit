---
'@doc-kit/generator-react': minor
'@node-core/doc-kit': patch
---

**BREAKING:** pages only link to their Markdown source when the new `html.showMarkdownLink` is `true`, and to their JSON when `json` or `json-all` runs in the same build, or `html.showJSONLink` is `true`.

- `<DocumentationIndex />` and the previous and next links work for pages in subdirectories.
- `head` attributes and URLs are escaped.
- A `components` entry can replace a built-in component.
