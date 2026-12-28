---
'@doc-kit/cli': minor
'@doc-kit/core': minor
'@doc-kit/generator-react': minor
---

**BREAKING:** `doc-kit dev` replaces `doc-kit preview`. It serves the site and updates the browser as you edit. Changing a Markdown file only builds that file's pages again. To serve a build, use a static file server, such as `npx serve out`.
