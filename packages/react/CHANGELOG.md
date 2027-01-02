# @doc-kit/generator-react

## 0.8.0

### Minor Changes

- [#1365](https://github.com/nodejs/doc-kit/pull/1365) [`8d49548`](https://github.com/nodejs/doc-kit/commit/8d49548515f40c539d8e4579a787ace16c8b758b) Thanks [@avivkeller](https://github.com/avivkeller)! - Code blocks and tabs can be replaced with the `#theme/CodeBox` and `#theme/CodeTabs` aliases in `imports`. Aliasing the built-in components' file paths no longer replaces them: use these instead

- [#1372](https://github.com/nodejs/doc-kit/pull/1372) [`a4976c3`](https://github.com/nodejs/doc-kit/commit/a4976c35b788fa1f8d1a00e37dd7472d6d143521) Thanks [@avivkeller](https://github.com/avivkeller)! - **Breaking:** `parser` replaces `markdown`, and its `remarkPlugins`, `rehypePlugins`, and `recmaPlugins`. It takes options for satteri (`features`, `mdastPlugins`, and `hastPlugins`), or a module that exports a function returning the mdast tree of a document, which can run remark plugins. rehype plugins, including those from npm, have to be rewritten as `hastPlugins`, and recma plugins are no longer supported.

  `jsx-ast.shiki` replaces the options of the Shiki plugin.

  For generators, `stringify` and `createHighlighter` replace the `markdown` key, `getProcessor`, and `getHighlighter`.

  These are removed from `@doc-kit/core`:

  - `plugins/shiki/rehype.mjs`
  - `plugins/type-annotations/remark.mjs` and `plugins/type-annotations/mdast.mjs`
  - `highlightToHtml()` of the highlighter, use `highlightToHast()` instead

- [#1365](https://github.com/nodejs/doc-kit/pull/1365) [`8d49548`](https://github.com/nodejs/doc-kit/commit/8d49548515f40c539d8e4579a787ace16c8b758b) Thanks [@avivkeller](https://github.com/avivkeller)! - The banner, theme switch, search box and sidebar are only part of the site's scripts and styles if its theme renders them, so a layout without them makes for a smaller site

- [#1372](https://github.com/nodejs/doc-kit/pull/1372) [`a4976c3`](https://github.com/nodejs/doc-kit/commit/a4976c35b788fa1f8d1a00e37dd7472d6d143521) Thanks [@avivkeller](https://github.com/avivkeller)! - **Breaking:** Bundler adapters no longer have a `compile` method, as `satteri` compiles the pages.

  Section pages show the footnotes they reference, which were links to nowhere, and those of composed pages no longer share ids.

  The built-in `FunctionSignature` component is now `Signature`, with its parameters as `SignatureItem` children instead of an `items` prop.

- [#1351](https://github.com/nodejs/doc-kit/pull/1351) [`dbbfcf5`](https://github.com/nodejs/doc-kit/commit/dbbfcf53ddfa24400a58fdf7e5d1717d9b214e9d) Thanks [@ovflowd](https://github.com/ovflowd)! - Markdown and MDX are parsed and compiled with `satteri` instead of unified, which makes builds about 30% faster. Platforms it has no native binary for use its WASM build.

  In MDX, a component on a line of its own is no longer wrapped in a paragraph. Adjacent code blocks written in HTML no longer become tabs.

- [#1360](https://github.com/nodejs/doc-kit/pull/1360) [`c5852df`](https://github.com/nodejs/doc-kit/commit/c5852df4108d089bb400ce1175533ce5fdf98d13) Thanks [@ovflowd](https://github.com/ovflowd)! - `orama-db` builds the search index in a worker thread, and no longer returns it when it writes it to an `output`.

- [#1344](https://github.com/nodejs/doc-kit/pull/1344) [`1700780`](https://github.com/nodejs/doc-kit/commit/1700780ff1ac1a871e40d20c107b6a576d77c304) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** pages only link to their Markdown source when the new `html.showMarkdownLink` is `true`, and to their JSON when `json` or `json-all` runs in the same build, or `html.showJSONLink` is `true`.

  - `<DocumentationIndex />` and the previous and next links work for pages in subdirectories.
  - `head` attributes and URLs are escaped.
  - A `components` entry can replace a built-in component.

### Patch Changes

- [#1363](https://github.com/nodejs/doc-kit/pull/1363) [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07) Thanks [@avivkeller](https://github.com/avivkeller)! - Table cells no longer break lines in the middle of words that fit on one

- [#1345](https://github.com/nodejs/doc-kit/pull/1345) [`2074887`](https://github.com/nodejs/doc-kit/commit/20748870ede084c634c27475f39cbf6bf618ebb0) Thanks [@avivkeller](https://github.com/avivkeller)! - Fix how pages behave in the browser:

  - The theme and the announcement banner work where `localStorage` is blocked.
  - The system's theme no longer flashes for readers who chose the other one.
  - Dismissing the global banner shows the version's own banner next.
  - A missing search index is requested once, and search recovers from a failed request.
  - Code blocks show their whole language name, such as `c++`.

- [#1358](https://github.com/nodejs/doc-kit/pull/1358) [`1c67aa5`](https://github.com/nodejs/doc-kit/commit/1c67aa54ebbe7aa0950ef3e848432291ff04c960) Thanks [@ovflowd](https://github.com/ovflowd)! - `--experimental-incremental` only compiles the pages that changed.

- [#1334](https://github.com/nodejs/doc-kit/pull/1334) [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e) Thanks [@avivkeller](https://github.com/avivkeller)! - Declare the supported Node.js versions, `^22.18.0 || >=24.0.0`, in `engines`.

- [#1325](https://github.com/nodejs/doc-kit/pull/1325) [`bae3239`](https://github.com/nodejs/doc-kit/commit/bae323939923f3d3b05ae13b3a98ded65313a240) Thanks [@ovflowd](https://github.com/ovflowd)! - Builds are faster: worker tasks take 4 files at a time instead of 10 (`chunkSize`), so a stage no longer waits on one large task.

- [#1356](https://github.com/nodejs/doc-kit/pull/1356) [`36fc8ca`](https://github.com/nodejs/doc-kit/commit/36fc8ca25e80920376187d6b3e8cfca12c290674) Thanks [@jaysinghrajpurohit913-stack](https://github.com/jaysinghrajpurohit913-stack)! - Resolve `preact` and all of its subpaths from the generator package.

- [#1342](https://github.com/nodejs/doc-kit/pull/1342) [`8662e98`](https://github.com/nodejs/doc-kit/commit/8662e9896eda87cfc246a9463628282734cb33fd) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** `processChunk` now takes `(items, deps)` instead of `(input, itemIndices, deps)`.

  Also removes the unused `Logger()`, `callIfBefore()`, `parseList()`, `extractPattern()` and GitHub Actions log transport, and moves `utils/html-minifier.mjs` to `@doc-kit/generator-react`.

- [#1332](https://github.com/nodejs/doc-kit/pull/1332) [`3dd9df0`](https://github.com/nodejs/doc-kit/commit/3dd9df05f49f209106b5c05a23a08c8f05d28268) Thanks [@ovflowd](https://github.com/ovflowd)! - `llms-txt-full` builds its pages in the worker threads, so the other generators no longer wait for it

- [#1363](https://github.com/nodejs/doc-kit/pull/1363) [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07) Thanks [@avivkeller](https://github.com/avivkeller)! - Parameters in brackets in a method's heading, such as `callback` in `mapLimit(coll[, callback])`, are marked as optional in its parameter list too, not only in its signature

- [#1346](https://github.com/nodejs/doc-kit/pull/1346) [`095b372`](https://github.com/nodejs/doc-kit/commit/095b37244bd62b0a510b94cabe95de49c8f8af12) Thanks [@avivkeller](https://github.com/avivkeller)! - Show all of a page's content:

  - Typed list items keep their further paragraphs, code blocks and lists, and stability indexes what follows their first paragraph.
  - A code block without a language is no longer dropped after another one.
  - A class that extends a link keeps it, instead of showing `extends undefined`.
  - The table of contents no longer cuts headings at a colon in code, such as `node:`.
  - Search results show `Promise<string>` instead of `Promise&lt;string&gt;`.
  - No "Source Code" link is shown without a `repository`.

- [#1388](https://github.com/nodejs/doc-kit/pull/1388) [`4f28a29`](https://github.com/nodejs/doc-kit/commit/4f28a2925407b4e2f459a0fd0a53891ae080db10) Thanks [@torch0x](https://github.com/torch0x)! - Render inline code in `<DocumentationIndex />` entry titles using `renderLabel`.

- [#1352](https://github.com/nodejs/doc-kit/pull/1352) [`61a9061`](https://github.com/nodejs/doc-kit/commit/61a9061180af50c5f9317be9aa9bda22e1283813) Thanks [@ovflowd](https://github.com/ovflowd)! - Type annotations of properties and parameters are rendered once per type rather than once per use, which makes builds a bit faster.

- [#1359](https://github.com/nodejs/doc-kit/pull/1359) [`f263902`](https://github.com/nodejs/doc-kit/commit/f263902badb0b73c21e7f5486810f63e26d78b47) Thanks [@ovflowd](https://github.com/ovflowd)! - `--experimental-incremental` leaves the search index as it is when no entry changed.
- Updated dependencies [[`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`a4976c3`](https://github.com/nodejs/doc-kit/commit/a4976c35b788fa1f8d1a00e37dd7472d6d143521), [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e), [`d82be7a`](https://github.com/nodejs/doc-kit/commit/d82be7a86be8af189b703881ab13fbbf397b8d89), [`e019529`](https://github.com/nodejs/doc-kit/commit/e019529abc212833603f8527acf581685934a448), [`bae3239`](https://github.com/nodejs/doc-kit/commit/bae323939923f3d3b05ae13b3a98ded65313a240), [`8662e98`](https://github.com/nodejs/doc-kit/commit/8662e9896eda87cfc246a9463628282734cb33fd), [`b45ecd8`](https://github.com/nodejs/doc-kit/commit/b45ecd85145f4e6517bc25e1000f0380aa9d65e9), [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07), [`095b372`](https://github.com/nodejs/doc-kit/commit/095b37244bd62b0a510b94cabe95de49c8f8af12), [`dbbfcf5`](https://github.com/nodejs/doc-kit/commit/dbbfcf53ddfa24400a58fdf7e5d1717d9b214e9d), [`61a9061`](https://github.com/nodejs/doc-kit/commit/61a9061180af50c5f9317be9aa9bda22e1283813), [`1d3fb89`](https://github.com/nodejs/doc-kit/commit/1d3fb8967dfc2f4c330bdc842bdb674d1908a89b), [`a997eab`](https://github.com/nodejs/doc-kit/commit/a997eab3d93e133b334b77b6a7194e9067372a21), [`899c8a2`](https://github.com/nodejs/doc-kit/commit/899c8a26ddc5f890e227de6a0ee23216267065cb)]:
  - @doc-kit/core@1.6.0

## 0.7.0

### Minor Changes

- [#1211](https://github.com/nodejs/doc-kit/pull/1211) [`f685721`](https://github.com/nodejs/doc-kit/commit/f6857215f977c6fecea265e0c1204cca9161979b) Thanks [@avivkeller](https://github.com/avivkeller)! - Add `doc-kit generate --experimental-incremental`

### Patch Changes

- [#1287](https://github.com/nodejs/doc-kit/pull/1287) [`3c32a65`](https://github.com/nodejs/doc-kit/commit/3c32a65b0a4268dc1ac3526512564b37ae031dd5) Thanks [@dcavalcante](https://github.com/dcavalcante)! - Load IBM Plex Mono box-drawing glyphs from Fontsource on demand for generated documentation.

- [#1297](https://github.com/nodejs/doc-kit/pull/1297) [`3338021`](https://github.com/nodejs/doc-kit/commit/333802123abaa89cdfe0083f0be20dd23271575a) Thanks [@avivkeller](https://github.com/avivkeller)! - Remove the unused `@orama/ui` dependency, which `@node-core/ui-components` already depends on for its search components

- [#1307](https://github.com/nodejs/doc-kit/pull/1307) [`50de305`](https://github.com/nodejs/doc-kit/commit/50de305fb49f5f03e975dbeae6538132f23cffb8) Thanks [@bjohansebas](https://github.com/bjohansebas)! - Only code tabs show their selected tab in the text color, rather than every tab list of a page, and themes can set that color with the `--code-tab-selected` CSS variable
- Updated dependencies [[`f685721`](https://github.com/nodejs/doc-kit/commit/f6857215f977c6fecea265e0c1204cca9161979b), [`c283105`](https://github.com/nodejs/doc-kit/commit/c283105166c243de3ca1a9c6415c42b1ae832ca1), [`e0de50d`](https://github.com/nodejs/doc-kit/commit/e0de50d8f883484fbabcae70f36c88ff285f54d8), [`1099e55`](https://github.com/nodejs/doc-kit/commit/1099e557bafcec86b603429c8480b4e05d7dbd11), [`6810e4d`](https://github.com/nodejs/doc-kit/commit/6810e4d0fb7cb895572efd664214b15ec8594479)]:
  - @doc-kit/core@1.5.0

## 0.6.2

### Patch Changes

- [#1290](https://github.com/nodejs/doc-kit/pull/1290) [`4b20d4c`](https://github.com/nodejs/doc-kit/commit/4b20d4c2077960b01193cbf2b43b9cf521ece3c9) Thanks [@avivkeller](https://github.com/avivkeller)! - Make `@rolldown/binding-wasm32-wasi` an optional dependency so `npm ci` no longer fails on non-wasm32 hosts with `EBADPLATFORM`

## 0.6.1

### Patch Changes

- Updated dependencies [[`6dbacc8`](https://github.com/nodejs/doc-kit/commit/6dbacc8921d68128880774a7ef17df3d5cdb9407)]:
  - @doc-kit/core@1.4.1

## 0.6.0

### Minor Changes

- [#1242](https://github.com/nodejs/doc-kit/pull/1242) [`b382b73`](https://github.com/nodejs/doc-kit/commit/b382b730c217f0b4a589bece55a05940974ee559) Thanks [@ovflowd](https://github.com/ovflowd)! - `all.html` moves out of the `html` generator into a new Node.js generator, `html-all` (`@node-core/doc-kit`), and `html`'s `generateAllPage` option is removed. `html-all` is spliced between `jsx-ast` and `html`, and adds `all.html`, every module page's content on one page, as a composed page. `html` renders a composed page, given with `parts`, from its parts' compiled content, one part at a time rather than building every part's elements first. Builds that want `all.html` add the `html-all` target.

- [#1240](https://github.com/nodejs/doc-kit/pull/1240) [`ad826e4`](https://github.com/nodejs/doc-kit/commit/ad826e46ffcb9b41f88e09edb2240756b0d78265) Thanks [@ovflowd](https://github.com/ovflowd)! - `metadata` and `section-pages` stream their input: with more than one thread, they start on their dependency's first chunk, so parsing, metadata and section pages overlap. The generated files are unchanged.

- [#1241](https://github.com/nodejs/doc-kit/pull/1241) [`caba57a`](https://github.com/nodejs/doc-kit/commit/caba57af7f24ea080641c704d877842f38b6a27c) Thanks [@ovflowd](https://github.com/ovflowd)! - `jsx-ast` and `html` stream their input, so with more than one thread, page building and rendering overlap with the generators before them. The generated files are unchanged, but `jsx-ast` now yields pages in the order their entries arrive, and once every page has arrived, a `{ manifest }` item listing their heads in the site's order, the synthetic pages last. Bundler adapters' `compile` can now be called before and while `buildServer` and `buildClient` run.

### Patch Changes

- [#1245](https://github.com/nodejs/doc-kit/pull/1245) [`41920cb`](https://github.com/nodejs/doc-kit/commit/41920cb4608f0c82e6473200d51daeba256234c3) Thanks [@adityareddy-dev](https://github.com/adityareddy-dev)! - Use a consistent link color for inline type annotations in light and dark themes.

- [#1192](https://github.com/nodejs/doc-kit/pull/1192) [`ff4d9ad`](https://github.com/nodejs/doc-kit/commit/ff4d9ad362da64214202e4d8c8b73aab293089fe) Thanks [@ovflowd](https://github.com/ovflowd)! - Replay the presses that hydrate an island, so a code block's first click or tap switches tabs or copies the code, and an island with `interaction: true` runs the click, Enter or Space that started it loading

- [#1192](https://github.com/nodejs/doc-kit/pull/1192) [`ff4d9ad`](https://github.com/nodejs/doc-kit/commit/ff4d9ad362da64214202e4d8c8b73aab293089fe) Thanks [@ovflowd](https://github.com/ovflowd)! - Scope the heading layout to API entry headings, mark the selected code tab and let tabs wrap on narrow screens, and add a canonical link and `theme-color` to the default template

- [#1251](https://github.com/nodejs/doc-kit/pull/1251) [`1655cb5`](https://github.com/nodejs/doc-kit/commit/1655cb590f321137851f1bb062c0692b6b673b46) Thanks [@btea](https://github.com/btea)! - Fix the search modal crashing with `Cannot read properties of undefined (reading 'split')` when a hit has no description, such as headings without a leading paragraph in the generated `orama-db.json` index.

- [#1256](https://github.com/nodejs/doc-kit/pull/1256) [`5db2f94`](https://github.com/nodejs/doc-kit/commit/5db2f94d5386efcf6f414d0b008c4a99f838bdc3) Thanks [@btea](https://github.com/btea)! - Fix a crash when a table's rows and cells are surrounded by whitespace text nodes, as `rehype-raw` 9.1.1 and later keep them. The transformer now finds the header row and the cells themselves instead of assuming they are the first children, and labels cells by their column.
- Updated dependencies [[`b65d7c1`](https://github.com/nodejs/doc-kit/commit/b65d7c1389a0f016d22466b9f1517e8b2c21a6bb), [`9c36634`](https://github.com/nodejs/doc-kit/commit/9c3663477b12805e9659c1e7c7e8344a7c1d9e22), [`b382b73`](https://github.com/nodejs/doc-kit/commit/b382b730c217f0b4a589bece55a05940974ee559), [`e1cbd76`](https://github.com/nodejs/doc-kit/commit/e1cbd769869bab49ef2a8c59986d4fcdfb806815), [`3d1c428`](https://github.com/nodejs/doc-kit/commit/3d1c4283625eb1ecb6d6470d4516e1a9b50633eb), [`265eb17`](https://github.com/nodejs/doc-kit/commit/265eb17783b13738fbca1346d076af7a7b541696), [`ad826e4`](https://github.com/nodejs/doc-kit/commit/ad826e46ffcb9b41f88e09edb2240756b0d78265), [`07858b1`](https://github.com/nodejs/doc-kit/commit/07858b11473dac2b7617b2caad78d6a7b08cb08f)]:
  - @doc-kit/core@1.4.0

## 0.5.3

### Patch Changes

- [#1203](https://github.com/nodejs/doc-kit/pull/1203) [`0e999db`](https://github.com/nodejs/doc-kit/commit/0e999dbe11d7993a74086df5d1152416f3a94508) Thanks [@helmipradita](https://github.com/helmipradita)! - Skip the `index` entry when building page URLs in the `sitemap` generator so the index page is only listed once under `indexURL`.

## 0.5.2

### Patch Changes

- [#1209](https://github.com/nodejs/doc-kit/pull/1209) [`68f559f`](https://github.com/nodejs/doc-kit/commit/68f559f0cba47cdd8af7675420263bcd80dba369) Thanks [@avivkeller](https://github.com/avivkeller)! - Fall back to PostCSS, rather than Lightning CSS's wasm build, on platforms without native Lightning CSS bindings

## 0.5.1

### Patch Changes

- [#1186](https://github.com/nodejs/doc-kit/pull/1186) [`5598f92`](https://github.com/nodejs/doc-kit/commit/5598f92b8744da867638fce81d17d3a4e4d8f24e) Thanks [@btea](https://github.com/btea)! - Fix template value replacement treating `$` sequences (such as `$$` in Makefile snippets) as special replacement patterns, which corrupted the rendered output.

- [#1179](https://github.com/nodejs/doc-kit/pull/1179) [`b8d7b77`](https://github.com/nodejs/doc-kit/commit/b8d7b7725f0dbe085d9f32af60fddd7459555af9) Thanks [@ovflowd](https://github.com/ovflowd)! - Builds use less memory, most of all with few threads: each worker's young generation is limited to 96MB, a single thread processes one chunk at a time and lets go of the pages' code before rendering them, and Vite's native bundler gets as many threads as doc-kit and returns the memory it frees. On the Node.js API docs, `--threads 1` now builds with Node.js's `--max-old-space-size=512`, and no longer crashes when `legacy-html` is built alongside other targets.

- [#1190](https://github.com/nodejs/doc-kit/pull/1190) [`060be4c`](https://github.com/nodejs/doc-kit/commit/060be4c012c06a8f97cb0b3e8223214bb82b7fdf) Thanks [@dbisina](https://github.com/dbisina)! - `orama-db.json` is now identical between builds of the same docs: documents get a stable `href` id instead of a time-based one, and are sorted by `href`.

- [#1178](https://github.com/nodejs/doc-kit/pull/1178) [`0321911`](https://github.com/nodejs/doc-kit/commit/03219116c78e7f4a721b4e39bc71ba54cb6f0ba8) Thanks [@ovflowd](https://github.com/ovflowd)! - Install fewer packages: `@doc-kit/core` updates `cosmiconfig` to v10 (TypeScript config files now load through Node's type stripping) and no longer installs `dedent`, and `@doc-kit/generator-react` estimates reading time with `Intl.Segmenter` instead of the `reading-time` package and updates `@node-core/ui-components` to 1.8.1, which no longer installs `@vcarl/remark-headings`.

- [#1196](https://github.com/nodejs/doc-kit/pull/1196) [`c9a2cdb`](https://github.com/nodejs/doc-kit/commit/c9a2cdb15cb2c8fab0eafa705c8aa7a4a2a828fc) Thanks [@avivkeller](https://github.com/avivkeller)! - Fall back on platforms without native Rolldown or Lightning CSS bindings
- Updated dependencies [[`e49eb52`](https://github.com/nodejs/doc-kit/commit/e49eb52472dfc2707a5966ee25c4dc7201360850), [`b8d7b77`](https://github.com/nodejs/doc-kit/commit/b8d7b7725f0dbe085d9f32af60fddd7459555af9), [`92efbbe`](https://github.com/nodejs/doc-kit/commit/92efbbeb727a38b178c9ccb63a3a4f9cfbc110a4), [`9e21017`](https://github.com/nodejs/doc-kit/commit/9e21017d9597e3f8b5a18a41f3db8e5de216213a), [`854a944`](https://github.com/nodejs/doc-kit/commit/854a944699b3a996cb3a8544deaec3fe916fd449), [`0321911`](https://github.com/nodejs/doc-kit/commit/03219116c78e7f4a721b4e39bc71ba54cb6f0ba8)]:
  - @doc-kit/core@1.3.1

## 0.5.0

### Minor Changes

- [#1156](https://github.com/nodejs/doc-kit/pull/1156) [`6d5f9d1`](https://github.com/nodejs/doc-kit/commit/6d5f9d17d9f265c62db0f878c4e03903881b11c9) Thanks [@ovflowd](https://github.com/ovflowd)! - Builds take about half the memory and a third of the time (measured on the Node.js API docs): Shiki registers each language once code in it is highlighted, highlighted code reaches pages as static markup rather than a tree per token, `all.html` is rendered by the worker pool, output is no longer minified by default (serve it compressed instead), idle workers end after 250ms, and each worker's heap is limited to 512MB, which Node.js's `--max-old-space-size` raises.

- [#1117](https://github.com/nodejs/doc-kit/pull/1117) [`d704bbf`](https://github.com/nodejs/doc-kit/commit/d704bbf87dbc65017b2e4f1a46a8c4f762f935d9) Thanks [@ovflowd](https://github.com/ovflowd)! - feat(html): navigate between pages client-side with the Navigation API, prefetching them on hover, keep the search index and remote config in memory across pages, scope speculation rules to links that leave the site, and hash fonts (reported through the bundler's new `fonts`) so every asset can be cached immutably

- [#1127](https://github.com/nodejs/doc-kit/pull/1127) [`c50e75f`](https://github.com/nodejs/doc-kit/commit/c50e75f8f50c84b6ff3b16b84059bd0f53ca5d1c) Thanks [@ovflowd](https://github.com/ovflowd)! - Add the `llms-txt-full` generator, writing a `llms-full.txt` file holding the Markdown of every page, each preceded by its URL.

- [#1157](https://github.com/nodejs/doc-kit/pull/1157) [`a4c9684`](https://github.com/nodejs/doc-kit/commit/a4c9684fd46f14b3bcbaf2e8f01a246a47ee27cd) Thanks [@ovflowd](https://github.com/ovflowd)! - Add a `markdown` option to add remark, rehype, and recma plugins to the generators processing Markdown, or configure the ones they use, such as Shiki. The `@doc-kit/core` modules the generators' pipelines replace are removed (`utils/remark.mjs`, `utils/remark-shiki.mjs`, and `utils/highlighter.mjs`), and `utils/type-annotations` moves to `plugins/type-annotations`

### Patch Changes

- [#1158](https://github.com/nodejs/doc-kit/pull/1158) [`ad96574`](https://github.com/nodejs/doc-kit/commit/ad96574b3787c715ec2ef3806e8d14037c600fac) Thanks [@ovflowd](https://github.com/ovflowd)! - Stop the Vite builds from warning about every `"use client"` directive in dependencies

- [#1162](https://github.com/nodejs/doc-kit/pull/1162) [`802ba72`](https://github.com/nodejs/doc-kit/commit/802ba72696f38f02e108367f3fe509c3825d4a4c) Thanks [@avivkeller](https://github.com/avivkeller)! - Allow trackpad swipe back and forward navigation
- Updated dependencies [[`6d5f9d1`](https://github.com/nodejs/doc-kit/commit/6d5f9d17d9f265c62db0f878c4e03903881b11c9), [`c50e75f`](https://github.com/nodejs/doc-kit/commit/c50e75f8f50c84b6ff3b16b84059bd0f53ca5d1c), [`a4c9684`](https://github.com/nodejs/doc-kit/commit/a4c9684fd46f14b3bcbaf2e8f01a246a47ee27cd)]:
  - @doc-kit/core@1.3.0

## 0.4.2

### Patch Changes

- [#1106](https://github.com/nodejs/doc-kit/pull/1106) [`cf6e157`](https://github.com/nodejs/doc-kit/commit/cf6e1577d9087208de0448cea2853b292de156f0) Thanks [@btea](https://github.com/btea)! - Render backticks in search result descriptions as inline code

## 0.4.1

### Patch Changes

- [#1116](https://github.com/nodejs/doc-kit/pull/1116) [`c5a3fe8`](https://github.com/nodejs/doc-kit/commit/c5a3fe851029fc8e65f812169a5098bd4873db9e) Thanks [@btea](https://github.com/btea)! - fix: resolve heading names that share a substring with their receiver

- [#1142](https://github.com/nodejs/doc-kit/pull/1142) [`3b3a4e9`](https://github.com/nodejs/doc-kit/commit/3b3a4e9a3b1ca93110dfa2907106ac6d49ba4997) Thanks [@avivkeller](https://github.com/avivkeller)! - fix(sitemap): emit fully resolved page URLs

## 0.4.0

### Minor Changes

- [#1110](https://github.com/nodejs/doc-kit/pull/1110) [`8fd0c13`](https://github.com/nodejs/doc-kit/commit/8fd0c13f0698affc25d78399584d1a75a8f389d2) Thanks [@avivkeller](https://github.com/avivkeller)! - feat(html): fetch the remote config once through a `useRemoteConfig` hook, and let its `versions` key replace the build-time version selector entries

### Patch Changes

- [#1104](https://github.com/nodejs/doc-kit/pull/1104) [`932ca57`](https://github.com/nodejs/doc-kit/commit/932ca57a9191f484403e3e5fe940a557ed969cc9) Thanks [@btea](https://github.com/btea)! - Avoid rendering empty label segments and ensure repeated label segments use unique keys.

- [#1101](https://github.com/nodejs/doc-kit/pull/1101) [`a2c0c60`](https://github.com/nodejs/doc-kit/commit/a2c0c607a8e7e254b83f06b157d78b0c84e2edce) Thanks [@ryzrr](https://github.com/ryzrr)! - fix(section-pages): re-target type annotation links on chunk pages
- Updated dependencies [[`615aabe`](https://github.com/nodejs/doc-kit/commit/615aabeb1955a8028146e26fd4589c1172f58367)]:
  - @doc-kit/core@1.2.1

## 0.3.1

### Patch Changes

- [#1079](https://github.com/nodejs/doc-kit/pull/1079) [`c4ec767`](https://github.com/nodejs/doc-kit/commit/c4ec76753c523cccb636a7f294669ec81d77dd47) Thanks [@avivkeller](https://github.com/avivkeller)! - feat: the `json` and `json-all` generators

- [#1102](https://github.com/nodejs/doc-kit/pull/1102) [`2611469`](https://github.com/nodejs/doc-kit/commit/26114692c914b78d2a58fb7b92a433c8a3214f52) Thanks [@avivkeller](https://github.com/avivkeller)! - fix(crosslinks): `renderLabel` the labels
- Updated dependencies [[`c4ec767`](https://github.com/nodejs/doc-kit/commit/c4ec76753c523cccb636a7f294669ec81d77dd47), [`2a356c3`](https://github.com/nodejs/doc-kit/commit/2a356c356858c631c45f1826edfa42a24b435d51)]:
  - @doc-kit/core@1.2.0

## 0.3.0

### Minor Changes

- [#1057](https://github.com/nodejs/doc-kit/pull/1057) [`da5d8e6`](https://github.com/nodejs/doc-kit/commit/da5d8e63d0d33fe7a95c46afb8d5140d576827b4) Thanks [@avivkeller](https://github.com/avivkeller)! - perf(html): one client entry chunk, HTML minification in the worker pool

- [#1090](https://github.com/nodejs/doc-kit/pull/1090) [`0a9dc37`](https://github.com/nodejs/doc-kit/commit/0a9dc37dc96f8044c76c3ca9b35e97895a87d1fd) Thanks [@avivkeller](https://github.com/avivkeller)! - perf: build the site one page at a time, and `all.html` from the module pages

- [#1057](https://github.com/nodejs/doc-kit/pull/1057) [`da5d8e6`](https://github.com/nodejs/doc-kit/commit/da5d8e63d0d33fe7a95c46afb8d5140d576827b4) Thanks [@avivkeller](https://github.com/avivkeller)! - feat: `dependent` generators and the `section-pages` generator

### Patch Changes

- [#1061](https://github.com/nodejs/doc-kit/pull/1061) [`aac7ef7`](https://github.com/nodejs/doc-kit/commit/aac7ef70439732f5a08c1273f47fc0796e937b1e) Thanks [@zeexzeex](https://github.com/zeexzeex)! - fix(html): list pages without a document-level stability index
- Updated dependencies [[`0a9dc37`](https://github.com/nodejs/doc-kit/commit/0a9dc37dc96f8044c76c3ca9b35e97895a87d1fd), [`da5d8e6`](https://github.com/nodejs/doc-kit/commit/da5d8e63d0d33fe7a95c46afb8d5140d576827b4)]:
  - @doc-kit/core@1.1.0

## 0.2.0

### Minor Changes

- [#1043](https://github.com/nodejs/doc-kit/pull/1043) [`81b6224`](https://github.com/nodejs/doc-kit/commit/81b6224dc7cbe50dc1b2958a9430ea6c94e78ff3) Thanks [@avivkeller](https://github.com/avivkeller)! - Make reading time opt-in via `showReadingTime`

### Patch Changes

- [#1034](https://github.com/nodejs/doc-kit/pull/1034) [`2a106f3`](https://github.com/nodejs/doc-kit/commit/2a106f3b40729b4ec9f6dbec739d14c67c1bd28b) Thanks [@btea](https://github.com/btea)! - Fix `[object Object]` in ChangeHistory aria-label and dropdown horizontal scrollbar

  - Change history labels were passing a JSX AST object instead of a plain text
    string to the `ChangeHistory` component, causing `aria-label` to render as
    `[object Object]`. Labels are now extracted as plain text via `remark-parse`.
  - The ChangeHistory dropdown could show a horizontal scrollbar when label text
    overflowed the fixed-width container. Added `overflow-wrap` and `word-break`
    rules to prevent this.

- [#1037](https://github.com/nodejs/doc-kit/pull/1037) [`49cb713`](https://github.com/nodejs/doc-kit/commit/49cb713d359cd1dd04268781b382d75297d23cdc) Thanks [@pmarkert](https://github.com/pmarkert)! - Constructors now render their own class as the return type instead of `void`

- [#1045](https://github.com/nodejs/doc-kit/pull/1045) [`4a22c85`](https://github.com/nodejs/doc-kit/commit/4a22c85dca917f52c773aba084191da7c622687e) Thanks [@avivkeller](https://github.com/avivkeller)! - Add a `<DocumentationIndex />` MDX component that renders the stability overview of every module, backed by a new `documentationIndex` export on `#theme/config` (replaces the `<!-- DOCUMENTATION_INDEX -->` comment)

- [#1023](https://github.com/nodejs/doc-kit/pull/1023) [`27a412a`](https://github.com/nodejs/doc-kit/commit/27a412ac35ab06e977b03b559e6525c0c5c5356c) Thanks [@btea](https://github.com/btea)! - Fix empty paragraphs in API docs when a typed parameter list contains trailing non-parameter items

  When a loose markdown list in the API docs starts with typed parameters (e.g. `actual`, `expected`, `Returns`) but also contains plain prose bullets (e.g. algorithm complexity notes), the entire list was previously treated as a parameter signature table. The non-parameter items had no name or type, causing them to render as empty `<section>` blocks on the built site.

  The fix splits the list at the first non-parameter item: typed items become the `FunctionSignature` table, and the remaining items render as regular markdown content.

- [#1036](https://github.com/nodejs/doc-kit/pull/1036) [`7670a78`](https://github.com/nodejs/doc-kit/commit/7670a782dc6dd532c5c3744b1e6ff35a1d15a152) Thanks [@avivkeller](https://github.com/avivkeller)! - Generate `index.html` from the input `index` document instead of a synthetic page

- [#1049](https://github.com/nodejs/doc-kit/pull/1049) [`8cc1fd0`](https://github.com/nodejs/doc-kit/commit/8cc1fd010ac38b16dd3c9bcd422c0ce0e5eb483d) Thanks [@avivkeller](https://github.com/avivkeller)! - Render markdown summaries as markup instead of as their source

- Updated dependencies [[`27a412a`](https://github.com/nodejs/doc-kit/commit/27a412ac35ab06e977b03b559e6525c0c5c5356c), [`4a22c85`](https://github.com/nodejs/doc-kit/commit/4a22c85dca917f52c773aba084191da7c622687e), [`8cc1fd0`](https://github.com/nodejs/doc-kit/commit/8cc1fd010ac38b16dd3c9bcd422c0ce0e5eb483d)]:
  - @doc-kit/core@1.0.1

## 0.1.0

### Minor Changes

- [#1002](https://github.com/nodejs/doc-kit/pull/1002) [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5) Thanks [@avivkeller](https://github.com/avivkeller)! - Defaults are now project-neutral instead of Node.js-specific

- [#959](https://github.com/nodejs/doc-kit/pull/959) [`ca36039`](https://github.com/nodejs/doc-kit/commit/ca3603916bee58fb80c1ea3a2e0023c13903fc63) Thanks [@avivkeller](https://github.com/avivkeller)! - The React/JSX-based generators (`html` — previously `web` —, `jsx-ast`,
  `llms-txt`, `sitemap`, and `orama-db`) now live in the new
  `@doc-kit/generator-react` package and are loaded via import specifiers such as
  `@doc-kit/generator-react/html`. The corresponding `@doc-kit/core/*`
  package exports have been removed. The `web` generator is renamed to `html`:
  the CLI shorthand `web` keeps working as a deprecated alias, but the
  configuration key is now `html` instead of `web`.

### Patch Changes

- [#1012](https://github.com/nodejs/doc-kit/pull/1012) [`1da2390`](https://github.com/nodejs/doc-kit/commit/1da239076622e792145a38d2045dee404c3ad75f) Thanks [@avivkeller](https://github.com/avivkeller)! - Adds support for cross-links, opt-in with `showCrossLinks: true`

- [#1015](https://github.com/nodejs/doc-kit/pull/1015) [`43673d1`](https://github.com/nodejs/doc-kit/commit/43673d1785642cd26a3c6b5406a34d9eea42c68d) Thanks [@avivkeller](https://github.com/avivkeller)! - Resolve the React→Preact aliases to absolute paths and anchor package imports
  in generated virtual modules to the generator's own dependencies, so builds
  work under isolated installs (pnpm) that don't hoist Preact and the UI
  component packages to the project root.

- [#1018](https://github.com/nodejs/doc-kit/pull/1018) [`bfa8f0e`](https://github.com/nodejs/doc-kit/commit/bfa8f0e3bb49cba6bcbe780a61caf3e785bcb23b) Thanks [@avivkeller](https://github.com/avivkeller)! - Preload the theme's fonts

- Updated dependencies [[`96e1c26`](https://github.com/nodejs/doc-kit/commit/96e1c26482098aec1753d5fb1aeacb607f7e097f), [`7bd1b5b`](https://github.com/nodejs/doc-kit/commit/7bd1b5b15ba2a444bd9e746fb36236030919b273), [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0), [`d3306a2`](https://github.com/nodejs/doc-kit/commit/d3306a20bf913d2c83739215bc5692434ceef166), [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17), [`68751af`](https://github.com/nodejs/doc-kit/commit/68751af17a45cc0c8e76d36308fb1be3f1dec4af), [`c734403`](https://github.com/nodejs/doc-kit/commit/c7344034d83dd5858250a5cc386fbe729f07ede0), [`70b7526`](https://github.com/nodejs/doc-kit/commit/70b75269e9d0ed6b199c217bb268de96e65645c9), [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17), [`ada6540`](https://github.com/nodejs/doc-kit/commit/ada6540fe6c2c32cfa254187c159941b245ebf80), [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5), [`ca36039`](https://github.com/nodejs/doc-kit/commit/ca3603916bee58fb80c1ea3a2e0023c13903fc63), [`9ab2840`](https://github.com/nodejs/doc-kit/commit/9ab2840559d2f04a6db6b29bbf6c6d470a1dde0b), [`b73b704`](https://github.com/nodejs/doc-kit/commit/b73b70474a2c499c1be315ebf2595e6932124e19), [`cef45ca`](https://github.com/nodejs/doc-kit/commit/cef45caf14cba83c77c373f59cee7f33f9f3df9b), [`0bd347d`](https://github.com/nodejs/doc-kit/commit/0bd347da847e21c2501732c0acbdee7db1b0f8f1), [`e6f1769`](https://github.com/nodejs/doc-kit/commit/e6f176958f6323d054dc86c4437accc9340e6914), [`d0f0de0`](https://github.com/nodejs/doc-kit/commit/d0f0de069e9061b6684269b412029bdd3dd288ba), [`2f9defe`](https://github.com/nodejs/doc-kit/commit/2f9defe49cac2d0e95c6fb213075291509a50a5f), [`43a09f7`](https://github.com/nodejs/doc-kit/commit/43a09f7ae9cdd4a1863e98b067abcf104e8937f2), [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0)]:
  - @doc-kit/core@1.0.0
