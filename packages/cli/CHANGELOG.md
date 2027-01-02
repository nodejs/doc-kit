# @doc-kit/cli

## 1.3.0

### Minor Changes

- [#1336](https://github.com/nodejs/doc-kit/pull/1336) [`2cfeeab`](https://github.com/nodejs/doc-kit/commit/2cfeeab9c830294138b5d80eddd4a2fe6cb49799) Thanks [@avivkeller](https://github.com/avivkeller)! - `doc-kit preview -o <dir>` serves that directory as it is instead of building into it. The preview server is now `serve-static`.

### Patch Changes

- [#1334](https://github.com/nodejs/doc-kit/pull/1334) [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e) Thanks [@avivkeller](https://github.com/avivkeller)! - Declare the supported Node.js versions, `^22.18.0 || >=24.0.0`, in `engines`.

- [#1330](https://github.com/nodejs/doc-kit/pull/1330) [`e019529`](https://github.com/nodejs/doc-kit/commit/e019529abc212833603f8527acf581685934a448) Thanks [@ovflowd](https://github.com/ovflowd)! - Interrupting a build no longer leaves its temporary files behind
- Updated dependencies [[`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`a4976c3`](https://github.com/nodejs/doc-kit/commit/a4976c35b788fa1f8d1a00e37dd7472d6d143521), [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e), [`d82be7a`](https://github.com/nodejs/doc-kit/commit/d82be7a86be8af189b703881ab13fbbf397b8d89), [`e019529`](https://github.com/nodejs/doc-kit/commit/e019529abc212833603f8527acf581685934a448), [`bae3239`](https://github.com/nodejs/doc-kit/commit/bae323939923f3d3b05ae13b3a98ded65313a240), [`8662e98`](https://github.com/nodejs/doc-kit/commit/8662e9896eda87cfc246a9463628282734cb33fd), [`b45ecd8`](https://github.com/nodejs/doc-kit/commit/b45ecd85145f4e6517bc25e1000f0380aa9d65e9), [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`095b372`](https://github.com/nodejs/doc-kit/commit/095b37244bd62b0a510b94cabe95de49c8f8af12), [`dbbfcf5`](https://github.com/nodejs/doc-kit/commit/dbbfcf53ddfa24400a58fdf7e5d1717d9b214e9d), [`61a9061`](https://github.com/nodejs/doc-kit/commit/61a9061180af50c5f9317be9aa9bda22e1283813), [`1d3fb89`](https://github.com/nodejs/doc-kit/commit/1d3fb8967dfc2f4c330bdc842bdb674d1908a89b), [`a997eab`](https://github.com/nodejs/doc-kit/commit/a997eab3d93e133b334b77b6a7194e9067372a21), [`899c8a2`](https://github.com/nodejs/doc-kit/commit/899c8a26ddc5f890e227de6a0ee23216267065cb)]:
  - @doc-kit/core@1.6.0

## 1.2.0

### Minor Changes

- [#1211](https://github.com/nodejs/doc-kit/pull/1211) [`f685721`](https://github.com/nodejs/doc-kit/commit/f6857215f977c6fecea265e0c1204cca9161979b) Thanks [@avivkeller](https://github.com/avivkeller)! - Add `doc-kit generate --experimental-incremental`

### Patch Changes

- [#1152](https://github.com/nodejs/doc-kit/pull/1152) [`1099e55`](https://github.com/nodejs/doc-kit/commit/1099e557bafcec86b603429c8480b4e05d7dbd11) Thanks [@ovflowd](https://github.com/ovflowd)! - Remove the `legacy-html` and `legacy-html-all` generators, now that Node.js builds its API docs with the redesigned `html` generator. The `shiki.config.mjs` export of `@doc-kit/core` and the `coerceSemVer()` and `getCompatibleVersions()` helpers of its `utils/generators.mjs`, which only they used, are removed too

- [#1153](https://github.com/nodejs/doc-kit/pull/1153) [`6810e4d`](https://github.com/nodejs/doc-kit/commit/6810e4d0fb7cb895572efd664214b15ec8594479) Thanks [@ovflowd](https://github.com/ovflowd)! - Remove the `legacy-json` and `legacy-json-all` generators, and with them the `@node-core/doc-kit-legacy` package, now that Node.js builds the JSON of its API docs with the `json` and `json-all` generators
- Updated dependencies [[`f685721`](https://github.com/nodejs/doc-kit/commit/f6857215f977c6fecea265e0c1204cca9161979b), [`c283105`](https://github.com/nodejs/doc-kit/commit/c283105166c243de3ca1a9c6415c42b1ae832ca1), [`e0de50d`](https://github.com/nodejs/doc-kit/commit/e0de50d8f883484fbabcae70f36c88ff285f54d8), [`1099e55`](https://github.com/nodejs/doc-kit/commit/1099e557bafcec86b603429c8480b4e05d7dbd11), [`6810e4d`](https://github.com/nodejs/doc-kit/commit/6810e4d0fb7cb895572efd664214b15ec8594479)]:
  - @doc-kit/core@1.5.0

## 1.1.3

### Patch Changes

- Updated dependencies [[`6dbacc8`](https://github.com/nodejs/doc-kit/commit/6dbacc8921d68128880774a7ef17df3d5cdb9407)]:
  - @doc-kit/core@1.4.1

## 1.1.2

### Patch Changes

- [#1239](https://github.com/nodejs/doc-kit/pull/1239) [`b65d7c1`](https://github.com/nodejs/doc-kit/commit/b65d7c1389a0f016d22466b9f1517e8b2c21a6bb) Thanks [@ovflowd](https://github.com/ovflowd)! - `runGenerators` with `discardResults: true` in its configuration keeps none of the requested generators' output: each still runs to its end, and once nothing else reads its output, its chunks go as they are produced. The CLI's `generate` and `preview` commands use it, as they don't read the results.
- Updated dependencies [[`b65d7c1`](https://github.com/nodejs/doc-kit/commit/b65d7c1389a0f016d22466b9f1517e8b2c21a6bb), [`9c36634`](https://github.com/nodejs/doc-kit/commit/9c3663477b12805e9659c1e7c7e8344a7c1d9e22), [`b382b73`](https://github.com/nodejs/doc-kit/commit/b382b730c217f0b4a589bece55a05940974ee559), [`e1cbd76`](https://github.com/nodejs/doc-kit/commit/e1cbd769869bab49ef2a8c59986d4fcdfb806815), [`3d1c428`](https://github.com/nodejs/doc-kit/commit/3d1c4283625eb1ecb6d6470d4516e1a9b50633eb), [`265eb17`](https://github.com/nodejs/doc-kit/commit/265eb17783b13738fbca1346d076af7a7b541696), [`ad826e4`](https://github.com/nodejs/doc-kit/commit/ad826e46ffcb9b41f88e09edb2240756b0d78265), [`07858b1`](https://github.com/nodejs/doc-kit/commit/07858b11473dac2b7617b2caad78d6a7b08cb08f)]:
  - @doc-kit/core@1.4.0

## 1.1.1

### Patch Changes

- [#1207](https://github.com/nodejs/doc-kit/pull/1207) [`7cc63ea`](https://github.com/nodejs/doc-kit/commit/7cc63eada24f1e95dcf33846b9983c2fe4118db6) Thanks [@avivkeller](https://github.com/avivkeller)! - Include the `src` directory in the published package so the CLI binary can resolve its sources.

## 1.1.0

### Minor Changes

- [#1082](https://github.com/nodejs/doc-kit/pull/1082) [`9e21017`](https://github.com/nodejs/doc-kit/commit/9e21017d9597e3f8b5a18a41f3db8e5de216213a) Thanks [@btea](https://github.com/btea)! - Add a `doc-kit preview` command that serves the generated docs locally, building first when any `generate` option is passed. The default output directory (`./out`) is now defined in the shared configuration, so `generate` also writes there when no `--output` is given.

### Patch Changes

- Updated dependencies [[`e49eb52`](https://github.com/nodejs/doc-kit/commit/e49eb52472dfc2707a5966ee25c4dc7201360850), [`b8d7b77`](https://github.com/nodejs/doc-kit/commit/b8d7b7725f0dbe085d9f32af60fddd7459555af9), [`92efbbe`](https://github.com/nodejs/doc-kit/commit/92efbbeb727a38b178c9ccb63a3a4f9cfbc110a4), [`9e21017`](https://github.com/nodejs/doc-kit/commit/9e21017d9597e3f8b5a18a41f3db8e5de216213a), [`854a944`](https://github.com/nodejs/doc-kit/commit/854a944699b3a996cb3a8544deaec3fe916fd449), [`0321911`](https://github.com/nodejs/doc-kit/commit/03219116c78e7f4a721b4e39bc71ba54cb6f0ba8)]:
  - @doc-kit/core@1.3.1

## 1.0.5

### Patch Changes

- Updated dependencies [[`6d5f9d1`](https://github.com/nodejs/doc-kit/commit/6d5f9d17d9f265c62db0f878c4e03903881b11c9), [`c50e75f`](https://github.com/nodejs/doc-kit/commit/c50e75f8f50c84b6ff3b16b84059bd0f53ca5d1c), [`a4c9684`](https://github.com/nodejs/doc-kit/commit/a4c9684fd46f14b3bcbaf2e8f01a246a47ee27cd)]:
  - @doc-kit/core@1.3.0

## 1.0.4

### Patch Changes

- Updated dependencies [[`615aabe`](https://github.com/nodejs/doc-kit/commit/615aabeb1955a8028146e26fd4589c1172f58367)]:
  - @doc-kit/core@1.2.1

## 1.0.3

### Patch Changes

- Updated dependencies [[`c4ec767`](https://github.com/nodejs/doc-kit/commit/c4ec76753c523cccb636a7f294669ec81d77dd47), [`2a356c3`](https://github.com/nodejs/doc-kit/commit/2a356c356858c631c45f1826edfa42a24b435d51)]:
  - @doc-kit/core@1.2.0

## 1.0.2

### Patch Changes

- Updated dependencies [[`0a9dc37`](https://github.com/nodejs/doc-kit/commit/0a9dc37dc96f8044c76c3ca9b35e97895a87d1fd), [`da5d8e6`](https://github.com/nodejs/doc-kit/commit/da5d8e63d0d33fe7a95c46afb8d5140d576827b4)]:
  - @doc-kit/core@1.1.0

## 1.0.1

### Patch Changes

- Updated dependencies [[`27a412a`](https://github.com/nodejs/doc-kit/commit/27a412ac35ab06e977b03b559e6525c0c5c5356c), [`4a22c85`](https://github.com/nodejs/doc-kit/commit/4a22c85dca917f52c773aba084191da7c622687e), [`8cc1fd0`](https://github.com/nodejs/doc-kit/commit/8cc1fd010ac38b16dd3c9bcd422c0ce0e5eb483d)]:
  - @doc-kit/core@1.0.1

## 1.0.0

### Major Changes

- [#961](https://github.com/nodejs/doc-kit/pull/961) [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17) Thanks [@avivkeller](https://github.com/avivkeller)! - The doc-kit engine and CLI, previously published together as
  `@node-core/doc-kit`, are now published as two packages: `@doc-kit/core`
  (the engine) and `@doc-kit/cli` (the `doc-kit` command-line interface).
  The `@node-core/doc-kit` name now contains only the Node.js-specific
  generators (`api-links`, `addon-verify`, and `man-page`).

### Patch Changes

- Updated dependencies [[`96e1c26`](https://github.com/nodejs/doc-kit/commit/96e1c26482098aec1753d5fb1aeacb607f7e097f), [`7bd1b5b`](https://github.com/nodejs/doc-kit/commit/7bd1b5b15ba2a444bd9e746fb36236030919b273), [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0), [`d3306a2`](https://github.com/nodejs/doc-kit/commit/d3306a20bf913d2c83739215bc5692434ceef166), [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17), [`68751af`](https://github.com/nodejs/doc-kit/commit/68751af17a45cc0c8e76d36308fb1be3f1dec4af), [`c734403`](https://github.com/nodejs/doc-kit/commit/c7344034d83dd5858250a5cc386fbe729f07ede0), [`70b7526`](https://github.com/nodejs/doc-kit/commit/70b75269e9d0ed6b199c217bb268de96e65645c9), [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17), [`ada6540`](https://github.com/nodejs/doc-kit/commit/ada6540fe6c2c32cfa254187c159941b245ebf80), [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5), [`ca36039`](https://github.com/nodejs/doc-kit/commit/ca3603916bee58fb80c1ea3a2e0023c13903fc63), [`9ab2840`](https://github.com/nodejs/doc-kit/commit/9ab2840559d2f04a6db6b29bbf6c6d470a1dde0b), [`b73b704`](https://github.com/nodejs/doc-kit/commit/b73b70474a2c499c1be315ebf2595e6932124e19), [`cef45ca`](https://github.com/nodejs/doc-kit/commit/cef45caf14cba83c77c373f59cee7f33f9f3df9b), [`0bd347d`](https://github.com/nodejs/doc-kit/commit/0bd347da847e21c2501732c0acbdee7db1b0f8f1), [`e6f1769`](https://github.com/nodejs/doc-kit/commit/e6f176958f6323d054dc86c4437accc9340e6914), [`d0f0de0`](https://github.com/nodejs/doc-kit/commit/d0f0de069e9061b6684269b412029bdd3dd288ba), [`2f9defe`](https://github.com/nodejs/doc-kit/commit/2f9defe49cac2d0e95c6fb213075291509a50a5f), [`43a09f7`](https://github.com/nodejs/doc-kit/commit/43a09f7ae9cdd4a1863e98b067abcf104e8937f2), [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0)]:
  - @doc-kit/core@1.0.0
