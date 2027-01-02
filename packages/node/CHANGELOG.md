# @node-core/doc-kit

## 2.1.3

### Patch Changes

- [#1340](https://github.com/nodejs/doc-kit/pull/1340) [`0f4b249`](https://github.com/nodejs/doc-kit/commit/0f4b2497e57b1601db86caab23f1076375f54bd1) Thanks [@avivkeller](https://github.com/avivkeller)! - `addon-verify` only reads a file's name from the first line of its code block.

- [#1338](https://github.com/nodejs/doc-kit/pull/1338) [`0292cf3`](https://github.com/nodejs/doc-kit/commit/0292cf34f50b49fb345bd2676dd1c1eb811c5ff9) Thanks [@avivkeller](https://github.com/avivkeller)! - `api-links` no longer links private and computed methods, or crashes on `module.exports = { ...other }`.

- [#1334](https://github.com/nodejs/doc-kit/pull/1334) [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e) Thanks [@avivkeller](https://github.com/avivkeller)! - Declare the supported Node.js versions, `^22.18.0 || >=24.0.0`, in `engines`.

- [#1342](https://github.com/nodejs/doc-kit/pull/1342) [`8662e98`](https://github.com/nodejs/doc-kit/commit/8662e9896eda87cfc246a9463628282734cb33fd) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** `processChunk` now takes `(items, deps)` instead of `(input, itemIndices, deps)`.

  Also removes the unused `Logger()`, `callIfBefore()`, `parseList()`, `extractPattern()` and GitHub Actions log transport, and moves `utils/html-minifier.mjs` to `@doc-kit/generator-react`.

- [#1339](https://github.com/nodejs/doc-kit/pull/1339) [`a9d3db4`](https://github.com/nodejs/doc-kit/commit/a9d3db4a6cec50bd0d9dbb9a698643b22d196945) Thanks [@avivkeller](https://github.com/avivkeller)! - `man-page` keeps lines starting with `.` or `'`, whole flag and variable values, list numbers and hard breaks. A section whose configured slug matches no heading is left empty.

- [#1344](https://github.com/nodejs/doc-kit/pull/1344) [`1700780`](https://github.com/nodejs/doc-kit/commit/1700780ff1ac1a871e40d20c107b6a576d77c304) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** pages only link to their Markdown source when the new `html.showMarkdownLink` is `true`, and to their JSON when `json` or `json-all` runs in the same build, or `html.showJSONLink` is `true`.

  - `<DocumentationIndex />` and the previous and next links work for pages in subdirectories.
  - `head` attributes and URLs are escaped.
  - A `components` entry can replace a built-in component.

- Updated dependencies [[`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`a4976c3`](https://github.com/nodejs/doc-kit/commit/a4976c35b788fa1f8d1a00e37dd7472d6d143521), [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e), [`d82be7a`](https://github.com/nodejs/doc-kit/commit/d82be7a86be8af189b703881ab13fbbf397b8d89), [`e019529`](https://github.com/nodejs/doc-kit/commit/e019529abc212833603f8527acf581685934a448), [`bae3239`](https://github.com/nodejs/doc-kit/commit/bae323939923f3d3b05ae13b3a98ded65313a240), [`8662e98`](https://github.com/nodejs/doc-kit/commit/8662e9896eda87cfc246a9463628282734cb33fd), [`b45ecd8`](https://github.com/nodejs/doc-kit/commit/b45ecd85145f4e6517bc25e1000f0380aa9d65e9), [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`095b372`](https://github.com/nodejs/doc-kit/commit/095b37244bd62b0a510b94cabe95de49c8f8af12), [`dbbfcf5`](https://github.com/nodejs/doc-kit/commit/dbbfcf53ddfa24400a58fdf7e5d1717d9b214e9d), [`61a9061`](https://github.com/nodejs/doc-kit/commit/61a9061180af50c5f9317be9aa9bda22e1283813), [`1d3fb89`](https://github.com/nodejs/doc-kit/commit/1d3fb8967dfc2f4c330bdc842bdb674d1908a89b), [`a997eab`](https://github.com/nodejs/doc-kit/commit/a997eab3d93e133b334b77b6a7194e9067372a21), [`899c8a2`](https://github.com/nodejs/doc-kit/commit/899c8a26ddc5f890e227de6a0ee23216267065cb)]:
  - @doc-kit/core@1.6.0

## 2.1.2

### Patch Changes

- Updated dependencies [[`f685721`](https://github.com/nodejs/doc-kit/commit/f6857215f977c6fecea265e0c1204cca9161979b), [`c283105`](https://github.com/nodejs/doc-kit/commit/c283105166c243de3ca1a9c6415c42b1ae832ca1), [`e0de50d`](https://github.com/nodejs/doc-kit/commit/e0de50d8f883484fbabcae70f36c88ff285f54d8), [`1099e55`](https://github.com/nodejs/doc-kit/commit/1099e557bafcec86b603429c8480b4e05d7dbd11), [`6810e4d`](https://github.com/nodejs/doc-kit/commit/6810e4d0fb7cb895572efd664214b15ec8594479)]:
  - @doc-kit/core@1.5.0

## 2.1.1

### Patch Changes

- Updated dependencies [[`6dbacc8`](https://github.com/nodejs/doc-kit/commit/6dbacc8921d68128880774a7ef17df3d5cdb9407)]:
  - @doc-kit/core@1.4.1

## 2.1.0

### Minor Changes

- [#1242](https://github.com/nodejs/doc-kit/pull/1242) [`b382b73`](https://github.com/nodejs/doc-kit/commit/b382b730c217f0b4a589bece55a05940974ee559) Thanks [@ovflowd](https://github.com/ovflowd)! - `all.html` moves out of the `html` generator into a new Node.js generator, `html-all` (`@node-core/doc-kit`), and `html`'s `generateAllPage` option is removed. `html-all` is spliced between `jsx-ast` and `html`, and adds `all.html`, every module page's content on one page, as a composed page. `html` renders a composed page, given with `parts`, from its parts' compiled content, one part at a time rather than building every part's elements first. Builds that want `all.html` add the `html-all` target.

- [#1260](https://github.com/nodejs/doc-kit/pull/1260) [`7210fb7`](https://github.com/nodejs/doc-kit/commit/7210fb77aea4c00c21bfa6b762a49c40fa851d70) Thanks [@avivkeller](https://github.com/avivkeller)! - `man-page` renders `###` option groups as subsections and fixes options dropped after nested lists.

### Patch Changes

- Updated dependencies [[`b65d7c1`](https://github.com/nodejs/doc-kit/commit/b65d7c1389a0f016d22466b9f1517e8b2c21a6bb), [`9c36634`](https://github.com/nodejs/doc-kit/commit/9c3663477b12805e9659c1e7c7e8344a7c1d9e22), [`b382b73`](https://github.com/nodejs/doc-kit/commit/b382b730c217f0b4a589bece55a05940974ee559), [`e1cbd76`](https://github.com/nodejs/doc-kit/commit/e1cbd769869bab49ef2a8c59986d4fcdfb806815), [`3d1c428`](https://github.com/nodejs/doc-kit/commit/3d1c4283625eb1ecb6d6470d4516e1a9b50633eb), [`265eb17`](https://github.com/nodejs/doc-kit/commit/265eb17783b13738fbca1346d076af7a7b541696), [`ad826e4`](https://github.com/nodejs/doc-kit/commit/ad826e46ffcb9b41f88e09edb2240756b0d78265), [`07858b1`](https://github.com/nodejs/doc-kit/commit/07858b11473dac2b7617b2caad78d6a7b08cb08f)]:
  - @doc-kit/core@1.4.0

## 2.0.8

### Patch Changes

- [#1202](https://github.com/nodejs/doc-kit/pull/1202) [`ccd02e8`](https://github.com/nodejs/doc-kit/commit/ccd02e860cf0ed6e695f431d7cb99cccd596ed9e) Thanks [@kgeminicdev](https://github.com/kgeminicdev)! - The man page no longer drops the last environment variable when that section ends the input.

## 2.0.7

### Patch Changes

- [#1186](https://github.com/nodejs/doc-kit/pull/1186) [`5598f92`](https://github.com/nodejs/doc-kit/commit/5598f92b8744da867638fce81d17d3a4e4d8f24e) Thanks [@btea](https://github.com/btea)! - Fix template value replacement treating `$` sequences (such as `$$` in Makefile snippets) as special replacement patterns, which corrupted the rendered output.
- Updated dependencies [[`e49eb52`](https://github.com/nodejs/doc-kit/commit/e49eb52472dfc2707a5966ee25c4dc7201360850), [`b8d7b77`](https://github.com/nodejs/doc-kit/commit/b8d7b7725f0dbe085d9f32af60fddd7459555af9), [`92efbbe`](https://github.com/nodejs/doc-kit/commit/92efbbeb727a38b178c9ccb63a3a4f9cfbc110a4), [`9e21017`](https://github.com/nodejs/doc-kit/commit/9e21017d9597e3f8b5a18a41f3db8e5de216213a), [`854a944`](https://github.com/nodejs/doc-kit/commit/854a944699b3a996cb3a8544deaec3fe916fd449), [`0321911`](https://github.com/nodejs/doc-kit/commit/03219116c78e7f4a721b4e39bc71ba54cb6f0ba8)]:
  - @doc-kit/core@1.3.1

## 2.0.6

### Patch Changes

- Updated dependencies [[`6d5f9d1`](https://github.com/nodejs/doc-kit/commit/6d5f9d17d9f265c62db0f878c4e03903881b11c9), [`c50e75f`](https://github.com/nodejs/doc-kit/commit/c50e75f8f50c84b6ff3b16b84059bd0f53ca5d1c), [`a4c9684`](https://github.com/nodejs/doc-kit/commit/a4c9684fd46f14b3bcbaf2e8f01a246a47ee27cd)]:
  - @doc-kit/core@1.3.0

## 2.0.5

### Patch Changes

- [#1142](https://github.com/nodejs/doc-kit/pull/1142) [`3b3a4e9`](https://github.com/nodejs/doc-kit/commit/3b3a4e9a3b1ca93110dfa2907106ac6d49ba4997) Thanks [@avivkeller](https://github.com/avivkeller)! - fix(sitemap): emit fully resolved page URLs

## 2.0.4

### Patch Changes

- Updated dependencies [[`615aabe`](https://github.com/nodejs/doc-kit/commit/615aabeb1955a8028146e26fd4589c1172f58367)]:
  - @doc-kit/core@1.2.1

## 2.0.3

### Patch Changes

- Updated dependencies [[`c4ec767`](https://github.com/nodejs/doc-kit/commit/c4ec76753c523cccb636a7f294669ec81d77dd47), [`2a356c3`](https://github.com/nodejs/doc-kit/commit/2a356c356858c631c45f1826edfa42a24b435d51)]:
  - @doc-kit/core@1.2.0

## 2.0.2

### Patch Changes

- Updated dependencies [[`0a9dc37`](https://github.com/nodejs/doc-kit/commit/0a9dc37dc96f8044c76c3ca9b35e97895a87d1fd), [`da5d8e6`](https://github.com/nodejs/doc-kit/commit/da5d8e63d0d33fe7a95c46afb8d5140d576827b4)]:
  - @doc-kit/core@1.1.0

## 2.0.1

### Patch Changes

- Updated dependencies [[`27a412a`](https://github.com/nodejs/doc-kit/commit/27a412ac35ab06e977b03b559e6525c0c5c5356c), [`4a22c85`](https://github.com/nodejs/doc-kit/commit/4a22c85dca917f52c773aba084191da7c622687e), [`8cc1fd0`](https://github.com/nodejs/doc-kit/commit/8cc1fd010ac38b16dd3c9bcd422c0ce0e5eb483d)]:
  - @doc-kit/core@1.0.1

## 2.0.0

### Major Changes

- [#961](https://github.com/nodejs/doc-kit/pull/961) [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17) Thanks [@avivkeller](https://github.com/avivkeller)! - The Node.js-specific generators (`api-links`, `addon-verify`, and
  `man-page`) now live in the `@node-core/doc-kit` package and are loaded
  via import specifiers such as `@node-core/doc-kit/man-page`. The
  corresponding package exports have been removed from the doc-kit engine.
  The CLI shorthand names are unchanged.

### Minor Changes

- [#1002](https://github.com/nodejs/doc-kit/pull/1002) [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5) Thanks [@avivkeller](https://github.com/avivkeller)! - Add the `@node-core/doc-kit/config` preset

### Patch Changes

- [#997](https://github.com/nodejs/doc-kit/pull/997) [`4bafb28`](https://github.com/nodejs/doc-kit/commit/4bafb287eda25dc07be9525e16aa6bfc63ebad1d) Thanks [@btea](https://github.com/btea)! - Pin the `en-US` locale on builtin MDN type links that carry a hash fragment
  (e.g. `number`, `string`, `any`). Locale-less MDN URLs redirect to the
  visitor's preferred language, where heading anchor IDs are translated, so the
  original fragment (e.g. `#number_type`) no longer matches any anchor on the
  redirected page and the link fails to jump to the target section.
- Updated dependencies [[`96e1c26`](https://github.com/nodejs/doc-kit/commit/96e1c26482098aec1753d5fb1aeacb607f7e097f), [`7bd1b5b`](https://github.com/nodejs/doc-kit/commit/7bd1b5b15ba2a444bd9e746fb36236030919b273), [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0), [`d3306a2`](https://github.com/nodejs/doc-kit/commit/d3306a20bf913d2c83739215bc5692434ceef166), [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17), [`68751af`](https://github.com/nodejs/doc-kit/commit/68751af17a45cc0c8e76d36308fb1be3f1dec4af), [`c734403`](https://github.com/nodejs/doc-kit/commit/c7344034d83dd5858250a5cc386fbe729f07ede0), [`70b7526`](https://github.com/nodejs/doc-kit/commit/70b75269e9d0ed6b199c217bb268de96e65645c9), [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17), [`ada6540`](https://github.com/nodejs/doc-kit/commit/ada6540fe6c2c32cfa254187c159941b245ebf80), [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5), [`ca36039`](https://github.com/nodejs/doc-kit/commit/ca3603916bee58fb80c1ea3a2e0023c13903fc63), [`9ab2840`](https://github.com/nodejs/doc-kit/commit/9ab2840559d2f04a6db6b29bbf6c6d470a1dde0b), [`b73b704`](https://github.com/nodejs/doc-kit/commit/b73b70474a2c499c1be315ebf2595e6932124e19), [`cef45ca`](https://github.com/nodejs/doc-kit/commit/cef45caf14cba83c77c373f59cee7f33f9f3df9b), [`0bd347d`](https://github.com/nodejs/doc-kit/commit/0bd347da847e21c2501732c0acbdee7db1b0f8f1), [`e6f1769`](https://github.com/nodejs/doc-kit/commit/e6f176958f6323d054dc86c4437accc9340e6914), [`d0f0de0`](https://github.com/nodejs/doc-kit/commit/d0f0de069e9061b6684269b412029bdd3dd288ba), [`2f9defe`](https://github.com/nodejs/doc-kit/commit/2f9defe49cac2d0e95c6fb213075291509a50a5f), [`43a09f7`](https://github.com/nodejs/doc-kit/commit/43a09f7ae9cdd4a1863e98b067abcf104e8937f2), [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0)]:
  - @doc-kit/core@1.0.0
