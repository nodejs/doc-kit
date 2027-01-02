# @doc-kit/typedoc

## 0.3.0

### Minor Changes

- [#1337](https://github.com/nodejs/doc-kit/pull/1337) [`a611c7f`](https://github.com/nodejs/doc-kit/commit/a611c7f08939c816177e8a4354371530a9c69f00) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** `typedoc` is now a peer dependency: install it next to the plugin.

  Types that refer to themselves no longer overflow the stack, an overloaded method's page has one title, and rest arguments of events are listed.

### Patch Changes

- [#1334](https://github.com/nodejs/doc-kit/pull/1334) [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e) Thanks [@avivkeller](https://github.com/avivkeller)! - Declare the supported Node.js versions, `^22.18.0 || >=24.0.0`, in `engines`.

- [#1343](https://github.com/nodejs/doc-kit/pull/1343) [`d82be7a`](https://github.com/nodejs/doc-kit/commit/d82be7a86be8af189b703881ab13fbbf397b8d89) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** `generators/metadata/utils/slugger.mjs` is removed, use `github-slugger` instead. Headings such as `Node JS` get GitHub's anchor (`node-js`).

  - Every stability index links to its explanation, not only the first of each file.
  - Text around a reference such as `open(2)` keeps its spacing.
  - Headings in block quotes and list items no longer start a section.
  - Reference-style images and links to `.mdx` pages are resolved.
  - Union types no longer split table cells in the `json` output, and dots in file names are kept (`api.A.json`).

- Updated dependencies [[`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`a4976c3`](https://github.com/nodejs/doc-kit/commit/a4976c35b788fa1f8d1a00e37dd7472d6d143521), [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e), [`d82be7a`](https://github.com/nodejs/doc-kit/commit/d82be7a86be8af189b703881ab13fbbf397b8d89), [`e019529`](https://github.com/nodejs/doc-kit/commit/e019529abc212833603f8527acf581685934a448), [`bae3239`](https://github.com/nodejs/doc-kit/commit/bae323939923f3d3b05ae13b3a98ded65313a240), [`8662e98`](https://github.com/nodejs/doc-kit/commit/8662e9896eda87cfc246a9463628282734cb33fd), [`b45ecd8`](https://github.com/nodejs/doc-kit/commit/b45ecd85145f4e6517bc25e1000f0380aa9d65e9), [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`095b372`](https://github.com/nodejs/doc-kit/commit/095b37244bd62b0a510b94cabe95de49c8f8af12), [`dbbfcf5`](https://github.com/nodejs/doc-kit/commit/dbbfcf53ddfa24400a58fdf7e5d1717d9b214e9d), [`61a9061`](https://github.com/nodejs/doc-kit/commit/61a9061180af50c5f9317be9aa9bda22e1283813), [`1d3fb89`](https://github.com/nodejs/doc-kit/commit/1d3fb8967dfc2f4c330bdc842bdb674d1908a89b), [`a997eab`](https://github.com/nodejs/doc-kit/commit/a997eab3d93e133b334b77b6a7194e9067372a21), [`899c8a2`](https://github.com/nodejs/doc-kit/commit/899c8a26ddc5f890e227de6a0ee23216267065cb)]:
  - @doc-kit/core@1.6.0

## 0.2.1

### Patch Changes

- Updated dependencies [[`f685721`](https://github.com/nodejs/doc-kit/commit/f6857215f977c6fecea265e0c1204cca9161979b), [`c283105`](https://github.com/nodejs/doc-kit/commit/c283105166c243de3ca1a9c6415c42b1ae832ca1), [`e0de50d`](https://github.com/nodejs/doc-kit/commit/e0de50d8f883484fbabcae70f36c88ff285f54d8), [`1099e55`](https://github.com/nodejs/doc-kit/commit/1099e557bafcec86b603429c8480b4e05d7dbd11), [`6810e4d`](https://github.com/nodejs/doc-kit/commit/6810e4d0fb7cb895572efd664214b15ec8594479)]:
  - @doc-kit/core@1.5.0

## 0.2.0

### Minor Changes

- [#1284](https://github.com/nodejs/doc-kit/pull/1284) [`5b32a64`](https://github.com/nodejs/doc-kit/commit/5b32a64fd14bb8b5b8f8cdb1cc1ed35d81ceb859) Thanks [@avivkeller](https://github.com/avivkeller)! - Document inherited members only on the type declaring them. Types inheriting them link there from an "Inherited members" section, and get no member pages for them. Constructors, and members inherited from types outside the reference, are still documented on each type.

### Patch Changes

- Updated dependencies [[`6dbacc8`](https://github.com/nodejs/doc-kit/commit/6dbacc8921d68128880774a7ef17df3d5cdb9407)]:
  - @doc-kit/core@1.4.1

## 0.1.2

### Patch Changes

- Updated dependencies [[`b65d7c1`](https://github.com/nodejs/doc-kit/commit/b65d7c1389a0f016d22466b9f1517e8b2c21a6bb), [`9c36634`](https://github.com/nodejs/doc-kit/commit/9c3663477b12805e9659c1e7c7e8344a7c1d9e22), [`b382b73`](https://github.com/nodejs/doc-kit/commit/b382b730c217f0b4a589bece55a05940974ee559), [`e1cbd76`](https://github.com/nodejs/doc-kit/commit/e1cbd769869bab49ef2a8c59986d4fcdfb806815), [`3d1c428`](https://github.com/nodejs/doc-kit/commit/3d1c4283625eb1ecb6d6470d4516e1a9b50633eb), [`265eb17`](https://github.com/nodejs/doc-kit/commit/265eb17783b13738fbca1346d076af7a7b541696), [`ad826e4`](https://github.com/nodejs/doc-kit/commit/ad826e46ffcb9b41f88e09edb2240756b0d78265), [`07858b1`](https://github.com/nodejs/doc-kit/commit/07858b11473dac2b7617b2caad78d6a7b08cb08f)]:
  - @doc-kit/core@1.4.0

## 0.1.1

### Patch Changes

- Updated dependencies [[`e49eb52`](https://github.com/nodejs/doc-kit/commit/e49eb52472dfc2707a5966ee25c4dc7201360850), [`b8d7b77`](https://github.com/nodejs/doc-kit/commit/b8d7b7725f0dbe085d9f32af60fddd7459555af9), [`92efbbe`](https://github.com/nodejs/doc-kit/commit/92efbbeb727a38b178c9ccb63a3a4f9cfbc110a4), [`9e21017`](https://github.com/nodejs/doc-kit/commit/9e21017d9597e3f8b5a18a41f3db8e5de216213a), [`854a944`](https://github.com/nodejs/doc-kit/commit/854a944699b3a996cb3a8544deaec3fe916fd449), [`0321911`](https://github.com/nodejs/doc-kit/commit/03219116c78e7f4a721b4e39bc71ba54cb6f0ba8)]:
  - @doc-kit/core@1.3.1

## 0.1.0

### Minor Changes

- [#1125](https://github.com/nodejs/doc-kit/pull/1125) [`a987976`](https://github.com/nodejs/doc-kit/commit/a9879765692c8dfa5ab1da20fe0a0c09377e6094) Thanks [@ovflowd](https://github.com/ovflowd)! - Add `@doc-kit/typedoc`, a TypeDoc plugin writing the API reference of TypeScript projects as doc-kit Markdown.

### Patch Changes

- Updated dependencies [[`6d5f9d1`](https://github.com/nodejs/doc-kit/commit/6d5f9d17d9f265c62db0f878c4e03903881b11c9), [`c50e75f`](https://github.com/nodejs/doc-kit/commit/c50e75f8f50c84b6ff3b16b84059bd0f53ca5d1c), [`a4c9684`](https://github.com/nodejs/doc-kit/commit/a4c9684fd46f14b3bcbaf2e8f01a246a47ee27cd)]:
  - @doc-kit/core@1.3.0
