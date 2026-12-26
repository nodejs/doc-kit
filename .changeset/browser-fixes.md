---
'@doc-kit/generator-react': patch
---

Fix how pages behave in the browser:

- The theme and the announcement banner work where `localStorage` is blocked.
- The system's theme no longer flashes for readers who chose the other one.
- Dismissing the global banner shows the version's own banner next.
- A missing search index is requested once, and search recovers from a failed request.
- Code blocks show their whole language name, such as `c++`.
