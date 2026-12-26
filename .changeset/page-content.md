---
'@doc-kit/core': patch
'@doc-kit/generator-react': patch
---

Show all of a page's content:

- Typed list items keep their further paragraphs, code blocks and lists, and stability indexes what follows their first paragraph.
- A code block without a language is no longer dropped after another one.
- A class that extends a link keeps it, instead of showing `extends undefined`.
- The table of contents no longer cuts headings at a colon in code, such as `node:`.
- Search results show `Promise<string>` instead of `Promise&lt;string&gt;`.
- No "Source Code" link is shown without a `repository`.
