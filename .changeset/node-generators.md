---
'@node-core/doc-kit': patch
---

- `api-links` no longer links private and computed methods, or crashes on `module.exports = { ...other }`.
- `man-page` keeps lines starting with `.` or `'`, whole flag and variable values, list numbers and hard breaks. A section whose configured slug matches no heading is left empty.
