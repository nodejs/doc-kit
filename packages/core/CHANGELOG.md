# @doc-kit/core

## 1.6.0

### Minor Changes

- [#1372](https://github.com/nodejs/doc-kit/pull/1372) [`a4976c3`](https://github.com/nodejs/doc-kit/commit/a4976c35b788fa1f8d1a00e37dd7472d6d143521) Thanks [@avivkeller](https://github.com/avivkeller)! - **Breaking:** `parser` replaces `markdown`, and its `remarkPlugins`, `rehypePlugins`, and `recmaPlugins`. It takes options for satteri (`features`, `mdastPlugins`, and `hastPlugins`), or a module that exports a function returning the mdast tree of a document, which can run remark plugins. rehype plugins, including those from npm, have to be rewritten as `hastPlugins`, and recma plugins are no longer supported.

  `jsx-ast.shiki` replaces the options of the Shiki plugin.

  For generators, `stringify` and `createHighlighter` replace the `markdown` key, `getProcessor`, and `getHighlighter`.

  These are removed from `@doc-kit/core`:

  - `plugins/shiki/rehype.mjs`
  - `plugins/type-annotations/remark.mjs` and `plugins/type-annotations/mdast.mjs`
  - `highlightToHtml()` of the highlighter, use `highlightToHast()` instead

- [#1343](https://github.com/nodejs/doc-kit/pull/1343) [`d82be7a`](https://github.com/nodejs/doc-kit/commit/d82be7a86be8af189b703881ab13fbbf397b8d89) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** `generators/metadata/utils/slugger.mjs` is removed, use `github-slugger` instead. Headings such as `Node JS` get GitHub's anchor (`node-js`).

  - Every stability index links to its explanation, not only the first of each file.
  - Text around a reference such as `open(2)` keeps its spacing.
  - Headings in block quotes and list items no longer start a section.
  - Reference-style images and links to `.mdx` pages are resolved.
  - Union types no longer split table cells in the `json` output, and dots in file names are kept (`api.A.json`).

- [#1342](https://github.com/nodejs/doc-kit/pull/1342) [`8662e98`](https://github.com/nodejs/doc-kit/commit/8662e9896eda87cfc246a9463628282734cb33fd) Thanks [@avivkeller](https://github.com/avivkeller)! - **BREAKING:** `processChunk` now takes `(items, deps)` instead of `(input, itemIndices, deps)`.

  Also removes the unused `Logger()`, `callIfBefore()`, `parseList()`, `extractPattern()` and GitHub Actions log transport, and moves `utils/html-minifier.mjs` to `@doc-kit/generator-react`.

- [#1364](https://github.com/nodejs/doc-kit/pull/1364) [`b45ecd8`](https://github.com/nodejs/doc-kit/commit/b45ecd85145f4e6517bc25e1000f0380aa9d65e9) Thanks [@avivkeller](https://github.com/avivkeller)! - An `anchor` in a heading's YAML comment sets its anchor, in place of the one made from its text, so sites moving to doc-kit can keep their links working

- [#1351](https://github.com/nodejs/doc-kit/pull/1351) [`dbbfcf5`](https://github.com/nodejs/doc-kit/commit/dbbfcf53ddfa24400a58fdf7e5d1717d9b214e9d) Thanks [@ovflowd](https://github.com/ovflowd)! - Markdown and MDX are parsed and compiled with `satteri` instead of unified, which makes builds about 30% faster. Platforms it has no native binary for use its WASM build.

  In MDX, a component on a line of its own is no longer wrapped in a paragraph. Adjacent code blocks written in HTML no longer become tabs.

### Patch Changes

- [#1363](https://github.com/nodejs/doc-kit/pull/1363) [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07) Thanks [@avivkeller](https://github.com/avivkeller)! - Composed pages (with `parts`) no longer need a `content` in their metadata, or to be `synthetic`, for the site to build

- [#1334](https://github.com/nodejs/doc-kit/pull/1334) [`2b3dd68`](https://github.com/nodejs/doc-kit/commit/2b3dd68545a5f088fbdcf9bae48ce5151e53614e) Thanks [@avivkeller](https://github.com/avivkeller)! - Declare the supported Node.js versions, `^22.18.0 || >=24.0.0`, in `engines`.

- [#1330](https://github.com/nodejs/doc-kit/pull/1330) [`e019529`](https://github.com/nodejs/doc-kit/commit/e019529abc212833603f8527acf581685934a448) Thanks [@ovflowd](https://github.com/ovflowd)! - A build now fails when it can't download its changelog, index or type map, instead of building the documentation from the error page

- [#1325](https://github.com/nodejs/doc-kit/pull/1325) [`bae3239`](https://github.com/nodejs/doc-kit/commit/bae323939923f3d3b05ae13b3a98ded65313a240) Thanks [@ovflowd](https://github.com/ovflowd)! - Builds are faster: worker tasks take 4 files at a time instead of 10 (`chunkSize`), so a stage no longer waits on one large task.

- [#1363](https://github.com/nodejs/doc-kit/pull/1363) [`49b9e37`](https://github.com/nodejs/doc-kit/commit/49b9e37a87fba7b1f9c113add6fd7610d64a1f07) Thanks [@avivkeller](https://github.com/avivkeller)! - The Shiki plugin's `themes` option can have only a `light` or only a `dark` theme, which code is then always shown in

- [#1346](https://github.com/nodejs/doc-kit/pull/1346) [`095b372`](https://github.com/nodejs/doc-kit/commit/095b37244bd62b0a510b94cabe95de49c8f8af12) Thanks [@avivkeller](https://github.com/avivkeller)! - Show all of a page's content:

  - Typed list items keep their further paragraphs, code blocks and lists, and stability indexes what follows their first paragraph.
  - A code block without a language is no longer dropped after another one.
  - A class that extends a link keeps it, instead of showing `extends undefined`.
  - The table of contents no longer cuts headings at a colon in code, such as `node:`.
  - Search results show `Promise<string>` instead of `Promise&lt;string&gt;`.
  - No "Source Code" link is shown without a `repository`.

- [#1352](https://github.com/nodejs/doc-kit/pull/1352) [`61a9061`](https://github.com/nodejs/doc-kit/commit/61a9061180af50c5f9317be9aa9bda22e1283813) Thanks [@ovflowd](https://github.com/ovflowd)! - Type annotations of properties and parameters are rendered once per type rather than once per use, which makes builds a bit faster.

- [#1355](https://github.com/nodejs/doc-kit/pull/1355) [`1d3fb89`](https://github.com/nodejs/doc-kit/commit/1d3fb8967dfc2f4c330bdc842bdb674d1908a89b) Thanks [@torch0x](https://github.com/torch0x)! - Resolve reference-style Markdown images (`![alt][ref]`) into `image` nodes before reference definitions are removed from the AST, preserving `url`, `alt`, and optional `title`.

- [#1341](https://github.com/nodejs/doc-kit/pull/1341) [`a997eab`](https://github.com/nodejs/doc-kit/commit/a997eab3d93e133b334b77b6a7194e9067372a21) Thanks [@avivkeller](https://github.com/avivkeller)! - Fix how runs are configured, started and stopped:

  - A failed run stops its workers and reports the original error.
  - Each `runGenerators()` call starts afresh.
  - A file matched by several `input` patterns is read once, and `input` and `ignore` can be a single pattern.
  - `threads` and `chunkSize` values that aren't whole numbers are rejected.

- [#1389](https://github.com/nodejs/doc-kit/pull/1389) [`899c8a2`](https://github.com/nodejs/doc-kit/commit/899c8a26ddc5f890e227de6a0ee23216267065cb) Thanks [@aryan-astra](https://github.com/aryan-astra)! - Keep prose bullets starting with words like `TypeScript` or `ReturnsValue` in the description after a parameter list and preserve the declared return value.

## 1.5.0

### Minor Changes

- [#1211](https://github.com/nodejs/doc-kit/pull/1211) [`f685721`](https://github.com/nodejs/doc-kit/commit/f6857215f977c6fecea265e0c1204cca9161979b) Thanks [@avivkeller](https://github.com/avivkeller)! - Add `doc-kit generate --experimental-incremental`

- [#1235](https://github.com/nodejs/doc-kit/pull/1235) [`c283105`](https://github.com/nodejs/doc-kit/commit/c283105166c243de3ca1a9c6415c42b1ae832ca1) Thanks [@ovflowd](https://github.com/ovflowd)! - Code is highlighted with fewer grammars by default, as each one takes its own memory on every thread: JavaScript (`js`, `mjs`, `cjs`, `javascript`) with TypeScript's grammar, which already highlights types, and C++ (`cpp`, `c++`) with C's. The Shiki plugin's `langAlias` option takes precedence over these defaults, so `{ cpp: 'cpp', 'c++': 'cpp' }` brings back C++'s own grammar, and aliases now keep working once a grammar with the same aliases is registered. A highlighter's `resolveLanguage` now returns the language code is highlighted as, as its Shiki instance names it (`typescript` for `mjs`): highlight with what it returns. Transformers see that language too.

- [#1152](https://github.com/nodejs/doc-kit/pull/1152) [`1099e55`](https://github.com/nodejs/doc-kit/commit/1099e557bafcec86b603429c8480b4e05d7dbd11) Thanks [@ovflowd](https://github.com/ovflowd)! - Remove the `legacy-html` and `legacy-html-all` generators, now that Node.js builds its API docs with the redesigned `html` generator. The `shiki.config.mjs` export of `@doc-kit/core` and the `coerceSemVer()` and `getCompatibleVersions()` helpers of its `utils/generators.mjs`, which only they used, are removed too

- [#1153](https://github.com/nodejs/doc-kit/pull/1153) [`6810e4d`](https://github.com/nodejs/doc-kit/commit/6810e4d0fb7cb895572efd664214b15ec8594479) Thanks [@ovflowd](https://github.com/ovflowd)! - Remove the `legacy-json` and `legacy-json-all` generators, and with them the `@node-core/doc-kit-legacy` package, now that Node.js builds the JSON of its API docs with the `json` and `json-all` generators

### Patch Changes

- [#1320](https://github.com/nodejs/doc-kit/pull/1320) [`e0de50d`](https://github.com/nodejs/doc-kit/commit/e0de50d8f883484fbabcae70f36c88ff285f54d8) Thanks [@avivkeller](https://github.com/avivkeller)! - The configured `version` keeps its prerelease tag, so documentation built for `v27.0.0-alpha.0.3.0` names that release instead of `v27.0.0`.

## 1.4.1

### Patch Changes

- [#1286](https://github.com/nodejs/doc-kit/pull/1286) [`6dbacc8`](https://github.com/nodejs/doc-kit/commit/6dbacc8921d68128880774a7ef17df3d5cdb9407) Thanks [@avivkeller](https://github.com/avivkeller)! - Read `index` files whose list items start with `-` or `+`, not only `*`

## 1.4.0

### Minor Changes

- [#1239](https://github.com/nodejs/doc-kit/pull/1239) [`b65d7c1`](https://github.com/nodejs/doc-kit/commit/b65d7c1389a0f016d22466b9f1517e8b2c21a6bb) Thanks [@ovflowd](https://github.com/ovflowd)! - `runGenerators` with `discardResults: true` in its configuration keeps none of the requested generators' output: each still runs to its end, and once nothing else reads its output, its chunks go as they are produced. The CLI's `generate` and `preview` commands use it, as they don't read the results.

- [#1238](https://github.com/nodejs/doc-kit/pull/1238) [`265eb17`](https://github.com/nodejs/doc-kit/commit/265eb17783b13738fbca1346d076af7a7b541696) Thanks [@ovflowd](https://github.com/ovflowd)! - Generators can set `streamsInput: true` to receive their dependency's output as an async iterable of chunks as they are produced, instead of waiting for all of it. With one thread, the input is collected first and arrives as its only chunk. The cache runs a streamed generator once for every reader, and lets a chunk go once all of them have read it.

- [#1240](https://github.com/nodejs/doc-kit/pull/1240) [`ad826e4`](https://github.com/nodejs/doc-kit/commit/ad826e46ffcb9b41f88e09edb2240756b0d78265) Thanks [@ovflowd](https://github.com/ovflowd)! - `metadata` and `section-pages` stream their input: with more than one thread, they start on their dependency's first chunk, so parsing, metadata and section pages overlap. The generated files are unchanged.

### Patch Changes

- [#1236](https://github.com/nodejs/doc-kit/pull/1236) [`9c36634`](https://github.com/nodejs/doc-kit/commit/9c3663477b12805e9659c1e7c7e8344a7c1d9e22) Thanks [@ovflowd](https://github.com/ovflowd)! - The nodes of `metadata`'s entries no longer keep their `position` in the source once they are parsed, since nothing after `metadata` reads it. Builds hold less in memory and are faster, and the output of `json-simple` no longer has them either, now about a third of its size.

- [#1242](https://github.com/nodejs/doc-kit/pull/1242) [`b382b73`](https://github.com/nodejs/doc-kit/commit/b382b730c217f0b4a589bece55a05940974ee559) Thanks [@ovflowd](https://github.com/ovflowd)! - `all.html` moves out of the `html` generator into a new Node.js generator, `html-all` (`@node-core/doc-kit`), and `html`'s `generateAllPage` option is removed. `html-all` is spliced between `jsx-ast` and `html`, and adds `all.html`, every module page's content on one page, as a composed page. `html` renders a composed page, given with `parts`, from its parts' compiled content, one part at a time rather than building every part's elements first. Builds that want `all.html` add the `html-all` target.

- [#1232](https://github.com/nodejs/doc-kit/pull/1232) [`e1cbd76`](https://github.com/nodejs/doc-kit/commit/e1cbd769869bab49ef2a8c59986d4fcdfb806815) Thanks [@ovflowd](https://github.com/ovflowd)! - Keep leading, trailing and repeated hyphens in heading slugs, so anchors match the old Node.js doc tooling again (`#-c---check` instead of `#-check`).

- [#1243](https://github.com/nodejs/doc-kit/pull/1243) [`3d1c428`](https://github.com/nodejs/doc-kit/commit/3d1c4283625eb1ecb6d6470d4516e1a9b50633eb) Thanks [@ovflowd](https://github.com/ovflowd)! - Builds use up to 6 threads by default, instead of 4: with generators streaming into each other, more threads now pay off. On the Node.js API docs, the site build is ~15% faster at 6 threads than at 4, for ~20% more memory, while 8 threads were no faster than 6. The CPUs are counted with `os.availableParallelism()`, so a container or a CPU affinity limit lowers the default. `--threads` still sets any count.

- [#1237](https://github.com/nodejs/doc-kit/pull/1237) [`07858b1`](https://github.com/nodejs/doc-kit/commit/07858b11473dac2b7617b2caad78d6a7b08cb08f) Thanks [@ovflowd](https://github.com/ovflowd)! - `worker.stream` also accepts an async iterable of batches, starting each batch's chunks while earlier ones still run. It keeps only a few chunks per thread in flight so concurrent generators share the worker pool, and still yields results in submission order.

## 1.3.1

### Patch Changes

- [#1187](https://github.com/nodejs/doc-kit/pull/1187) [`e49eb52`](https://github.com/nodejs/doc-kit/commit/e49eb52472dfc2707a5966ee25c4dc7201360850) Thanks [@dxnnystyles](https://github.com/dxnnystyles)! - Keep json-simple output generation from mutating shared metadata entries.

- [#1179](https://github.com/nodejs/doc-kit/pull/1179) [`b8d7b77`](https://github.com/nodejs/doc-kit/commit/b8d7b7725f0dbe085d9f32af60fddd7459555af9) Thanks [@ovflowd](https://github.com/ovflowd)! - Builds use less memory, most of all with few threads: each worker's young generation is limited to 96MB, a single thread processes one chunk at a time and lets go of the pages' code before rendering them, and Vite's native bundler gets as many threads as doc-kit and returns the memory it frees. On the Node.js API docs, `--threads 1` now builds with Node.js's `--max-old-space-size=512`, and no longer crashes when `legacy-html` is built alongside other targets.

- [#1180](https://github.com/nodejs/doc-kit/pull/1180) [`92efbbe`](https://github.com/nodejs/doc-kit/commit/92efbbeb727a38b178c9ccb63a3a4f9cfbc110a4) Thanks [@ovflowd](https://github.com/ovflowd)! - Find input files with Node.js's `fs.globSync` instead of `tinyglobby` and `glob-parent`.

- [#1082](https://github.com/nodejs/doc-kit/pull/1082) [`9e21017`](https://github.com/nodejs/doc-kit/commit/9e21017d9597e3f8b5a18a41f3db8e5de216213a) Thanks [@btea](https://github.com/btea)! - Add a `doc-kit preview` command that serves the generated docs locally, building first when any `generate` option is passed. The default output directory (`./out`) is now defined in the shared configuration, so `generate` also writes there when no `--output` is given.

- [#1193](https://github.com/nodejs/doc-kit/pull/1193) [`854a944`](https://github.com/nodejs/doc-kit/commit/854a944699b3a996cb3a8544deaec3fe916fd449) Thanks [@OKAN-SOFTWARE](https://github.com/OKAN-SOFTWARE)! - Keep worker results and discovered source files in deterministic order so repeated documentation builds produce stable output.

- [#1178](https://github.com/nodejs/doc-kit/pull/1178) [`0321911`](https://github.com/nodejs/doc-kit/commit/03219116c78e7f4a721b4e39bc71ba54cb6f0ba8) Thanks [@ovflowd](https://github.com/ovflowd)! - Install fewer packages: `@doc-kit/core` updates `cosmiconfig` to v10 (TypeScript config files now load through Node's type stripping) and no longer installs `dedent`, and `@doc-kit/generator-react` estimates reading time with `Intl.Segmenter` instead of the `reading-time` package and updates `@node-core/ui-components` to 1.8.1, which no longer installs `@vcarl/remark-headings`.

## 1.3.0

### Minor Changes

- [#1156](https://github.com/nodejs/doc-kit/pull/1156) [`6d5f9d1`](https://github.com/nodejs/doc-kit/commit/6d5f9d17d9f265c62db0f878c4e03903881b11c9) Thanks [@ovflowd](https://github.com/ovflowd)! - Builds take about half the memory and a third of the time (measured on the Node.js API docs): Shiki registers each language once code in it is highlighted, highlighted code reaches pages as static markup rather than a tree per token, `all.html` is rendered by the worker pool, output is no longer minified by default (serve it compressed instead), idle workers end after 250ms, and each worker's heap is limited to 512MB, which Node.js's `--max-old-space-size` raises.

- [#1127](https://github.com/nodejs/doc-kit/pull/1127) [`c50e75f`](https://github.com/nodejs/doc-kit/commit/c50e75f8f50c84b6ff3b16b84059bd0f53ca5d1c) Thanks [@ovflowd](https://github.com/ovflowd)! - Add the `llms-txt-full` generator, writing a `llms-full.txt` file holding the Markdown of every page, each preceded by its URL.

- [#1157](https://github.com/nodejs/doc-kit/pull/1157) [`a4c9684`](https://github.com/nodejs/doc-kit/commit/a4c9684fd46f14b3bcbaf2e8f01a246a47ee27cd) Thanks [@ovflowd](https://github.com/ovflowd)! - Add a `markdown` option to add remark, rehype, and recma plugins to the generators processing Markdown, or configure the ones they use, such as Shiki. The `@doc-kit/core` modules the generators' pipelines replace are removed (`utils/remark.mjs`, `utils/remark-shiki.mjs`, and `utils/highlighter.mjs`), and `utils/type-annotations` moves to `plugins/type-annotations`

## 1.2.1

### Patch Changes

- [#1105](https://github.com/nodejs/doc-kit/pull/1105) [`615aabe`](https://github.com/nodejs/doc-kit/commit/615aabeb1955a8028146e26fd4589c1172f58367) Thanks [@ryzrr](https://github.com/ryzrr)! - fix(metadata): link class types whose name starts with an acronym

## 1.2.0

### Minor Changes

- [#1079](https://github.com/nodejs/doc-kit/pull/1079) [`c4ec767`](https://github.com/nodejs/doc-kit/commit/c4ec76753c523cccb636a7f294669ec81d77dd47) Thanks [@avivkeller](https://github.com/avivkeller)! - feat: the `json` and `json-all` generators

### Patch Changes

- [#1058](https://github.com/nodejs/doc-kit/pull/1058) [`2a356c3`](https://github.com/nodejs/doc-kit/commit/2a356c356858c631c45f1826edfa42a24b435d51) Thanks [@zeexzeex](https://github.com/zeexzeex)! - fix: respect `--log-level` in worker threads

## 1.1.0

### Minor Changes

- [#1090](https://github.com/nodejs/doc-kit/pull/1090) [`0a9dc37`](https://github.com/nodejs/doc-kit/commit/0a9dc37dc96f8044c76c3ca9b35e97895a87d1fd) Thanks [@avivkeller](https://github.com/avivkeller)! - perf: build the site one page at a time, and `all.html` from the module pages

- [#1057](https://github.com/nodejs/doc-kit/pull/1057) [`da5d8e6`](https://github.com/nodejs/doc-kit/commit/da5d8e63d0d33fe7a95c46afb8d5140d576827b4) Thanks [@avivkeller](https://github.com/avivkeller)! - feat: `dependent` generators and the `section-pages` generator

## 1.0.1

### Patch Changes

- [#1023](https://github.com/nodejs/doc-kit/pull/1023) [`27a412a`](https://github.com/nodejs/doc-kit/commit/27a412ac35ab06e977b03b559e6525c0c5c5356c) Thanks [@btea](https://github.com/btea)! - Fix empty paragraphs in API docs when a typed parameter list contains trailing non-parameter items

  When a loose markdown list in the API docs starts with typed parameters (e.g. `actual`, `expected`, `Returns`) but also contains plain prose bullets (e.g. algorithm complexity notes), the entire list was previously treated as a parameter signature table. The non-parameter items had no name or type, causing them to render as empty `<section>` blocks on the built site.

  The fix splits the list at the first non-parameter item: typed items become the `FunctionSignature` table, and the remaining items render as regular markdown content.

- [#1045](https://github.com/nodejs/doc-kit/pull/1045) [`4a22c85`](https://github.com/nodejs/doc-kit/commit/4a22c85dca917f52c773aba084191da7c622687e) Thanks [@avivkeller](https://github.com/avivkeller)! - MDX nodes in the HTML-string pipelines are now dropped, and do not crash.

- [#1049](https://github.com/nodejs/doc-kit/pull/1049) [`8cc1fd0`](https://github.com/nodejs/doc-kit/commit/8cc1fd010ac38b16dd3c9bcd422c0ce0e5eb483d) Thanks [@avivkeller](https://github.com/avivkeller)! - Render markdown summaries as markup instead of as their source

## 1.0.0

### Major Changes

- [#961](https://github.com/nodejs/doc-kit/pull/961) [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17) Thanks [@avivkeller](https://github.com/avivkeller)! - The doc-kit engine and CLI, previously published together as
  `@node-core/doc-kit`, are now published as two packages: `@doc-kit/core`
  (the engine) and `@doc-kit/cli` (the `doc-kit` command-line interface).
  The `@node-core/doc-kit` name now contains only the Node.js-specific
  generators (`api-links`, `addon-verify`, and `man-page`).

- [#960](https://github.com/nodejs/doc-kit/pull/960) [`c734403`](https://github.com/nodejs/doc-kit/commit/c7344034d83dd5858250a5cc386fbe729f07ede0) Thanks [@avivkeller](https://github.com/avivkeller)! - The legacy-format generators (`legacy-html`, `legacy-html-all`,
  `legacy-json`, and `legacy-json-all`) now live in the new
  `@node-core/doc-kit-legacy` package and are loaded via import specifiers such
  as `@node-core/doc-kit-legacy/legacy-html`. The corresponding
  `@doc-kit/core/*` package exports have been removed. The CLI shorthand
  names are unchanged.

- [#961](https://github.com/nodejs/doc-kit/pull/961) [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17) Thanks [@avivkeller](https://github.com/avivkeller)! - The Node.js-specific generators (`api-links`, `addon-verify`, and
  `man-page`) now live in the `@node-core/doc-kit` package and are loaded
  via import specifiers such as `@node-core/doc-kit/man-page`. The
  corresponding package exports have been removed from the doc-kit engine.
  The CLI shorthand names are unchanged.

- [#959](https://github.com/nodejs/doc-kit/pull/959) [`ca36039`](https://github.com/nodejs/doc-kit/commit/ca3603916bee58fb80c1ea3a2e0023c13903fc63) Thanks [@avivkeller](https://github.com/avivkeller)! - The React/JSX-based generators (`html` — previously `web` —, `jsx-ast`,
  `llms-txt`, `sitemap`, and `orama-db`) now live in the new
  `@doc-kit/generator-react` package and are loaded via import specifiers such as
  `@doc-kit/generator-react/html`. The corresponding `@doc-kit/core/*`
  package exports have been removed. The `web` generator is renamed to `html`:
  the CLI shorthand `web` keeps working as a deprecated alias, but the
  configuration key is now `html` instead of `web`.

### Minor Changes

- [#939](https://github.com/nodejs/doc-kit/pull/939) [`7bd1b5b`](https://github.com/nodejs/doc-kit/commit/7bd1b5b15ba2a444bd9e746fb36236030919b273) Thanks [@avivkeller](https://github.com/avivkeller)! - Discover and load configuration files with `cosmiconfig`.

- [#911](https://github.com/nodejs/doc-kit/pull/911) [`ada6540`](https://github.com/nodejs/doc-kit/commit/ada6540fe6c2c32cfa254187c159941b245ebf80) Thanks [@avivkeller](https://github.com/avivkeller)! - Add banner opt-out

- [#958](https://github.com/nodejs/doc-kit/pull/958) [`0bd347d`](https://github.com/nodejs/doc-kit/commit/0bd347da847e21c2501732c0acbdee7db1b0f8f1) Thanks [@avivkeller](https://github.com/avivkeller)! - Generators are now loaded dynamically by import specifier instead of a static
  registry. `--target` accepts either a built-in shorthand name (`web`,
  `legacy-html`, …) or any import specifier resolving to a generator module
  (e.g. `some-package/generator` or `./my-generator.mjs`), and a generator's
  `dependsOn` is now a full import specifier. This lays the groundwork for
  splitting the built-in generators into separate packages and enables
  third-party generator packages.

- [#937](https://github.com/nodejs/doc-kit/pull/937) [`43a09f7`](https://github.com/nodejs/doc-kit/commit/43a09f7ae9cdd4a1863e98b067abcf104e8937f2) Thanks [@avivkeller](https://github.com/avivkeller)! - Make the `web` generator bundler-neutral through a custom adapter contract,
  with Vite 8.1 provided as the default adapter.

### Patch Changes

- [#964](https://github.com/nodejs/doc-kit/pull/964) [`96e1c26`](https://github.com/nodejs/doc-kit/commit/96e1c26482098aec1753d5fb1aeacb607f7e097f) Thanks [@avivkeller](https://github.com/avivkeller)! - Add `web.navigation`, which supplies the sidebar groups (`navigation.sidebar`)
  and the navigation bar items (`navigation.navbar`) from configuration.

- [#955](https://github.com/nodejs/doc-kit/pull/955) [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0) Thanks [@avivkeller](https://github.com/avivkeller)! - Close Orama search when the target link is on the same page

- [#968](https://github.com/nodejs/doc-kit/pull/968) [`d3306a2`](https://github.com/nodejs/doc-kit/commit/d3306a20bf913d2c83739215bc5692434ceef166) Thanks [@pimterry](https://github.com/pimterry)! - Resolve unions and arrays of display-name types (`{HTTP/2 Headers Object | vm.Module}`, `{HTTP/2 Headers Object[]}`), and stop capturing prose such as `U+007B ({), and U+007D (}).` as a type annotation.

- [#889](https://github.com/nodejs/doc-kit/pull/889) [`68751af`](https://github.com/nodejs/doc-kit/commit/68751af17a45cc0c8e76d36308fb1be3f1dec4af) Thanks [@bmuenzenmeyer](https://github.com/bmuenzenmeyer)! - Fix `relative()` URL resolution when the target path is a prefix of the current
  page's path (e.g. `/generators` from `/generators/web`): the target's final
  segment was consumed as a common directory, producing `.` instead of
  `../generators`. Unreachable in flat page layouts; surfaced by sites with
  nested input directories.

- [#945](https://github.com/nodejs/doc-kit/pull/945) [`70b7526`](https://github.com/nodejs/doc-kit/commit/70b75269e9d0ed6b199c217bb268de96e65645c9) Thanks [@avivkeller](https://github.com/avivkeller)! - Moved the package into a `packages/core` workspace.

- [#1002](https://github.com/nodejs/doc-kit/pull/1002) [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5) Thanks [@avivkeller](https://github.com/avivkeller)! - Defaults are now project-neutral instead of Node.js-specific

- [#946](https://github.com/nodejs/doc-kit/pull/946) [`9ab2840`](https://github.com/nodejs/doc-kit/commit/9ab2840559d2f04a6db6b29bbf6c6d470a1dde0b) Thanks [@btea](https://github.com/btea)! - Fix missing spaces in the riscv64 multithreading warning message, which
  previously concatenated as "failures whenallocating" and "spaceon riscv64".

- [#933](https://github.com/nodejs/doc-kit/pull/933) [`b73b704`](https://github.com/nodejs/doc-kit/commit/b73b70474a2c499c1be315ebf2595e6932124e19) Thanks [@vsolano9](https://github.com/vsolano9)! - Use short `DEP` codes for deprecation heading anchors.

- [#942](https://github.com/nodejs/doc-kit/pull/942) [`cef45ca`](https://github.com/nodejs/doc-kit/commit/cef45caf14cba83c77c373f59cee7f33f9f3df9b) Thanks [@btea](https://github.com/btea)! - Space union separators in type annotation values (`{string|URL}` is now rendered as `string | URL`).

- [#934](https://github.com/nodejs/doc-kit/pull/934) [`e6f1769`](https://github.com/nodejs/doc-kit/commit/e6f176958f6323d054dc86c4437accc9340e6914) Thanks [@avivkeller](https://github.com/avivkeller)! - Switches `oxc-parser` for `@swc/wasm`, since `oxc-parser` does not provide the needed bindings.

- [#919](https://github.com/nodejs/doc-kit/pull/919) [`d0f0de0`](https://github.com/nodejs/doc-kit/commit/d0f0de069e9061b6684269b412029bdd3dd288ba) Thanks [@MFA-G](https://github.com/MFA-G)! - Preserve deprecation codes in generated table-of-contents labels.

- [#963](https://github.com/nodejs/doc-kit/pull/963) [`2f9defe`](https://github.com/nodejs/doc-kit/commit/2f9defe49cac2d0e95c6fb213075291509a50a5f) Thanks [@btea](https://github.com/btea)! - Sync the URL hash when following same-page search hits

- [#955](https://github.com/nodejs/doc-kit/pull/955) [`b80958f`](https://github.com/nodejs/doc-kit/commit/b80958ff53dd2388d33ce8ed282b14a67d3374f0) Thanks [@avivkeller](https://github.com/avivkeller)! - Render markdown `code` snippets in the sidebar

- Updated dependencies [[`1da2390`](https://github.com/nodejs/doc-kit/commit/1da239076622e792145a38d2045dee404c3ad75f), [`c734403`](https://github.com/nodejs/doc-kit/commit/c7344034d83dd5858250a5cc386fbe729f07ede0), [`4bafb28`](https://github.com/nodejs/doc-kit/commit/4bafb287eda25dc07be9525e16aa6bfc63ebad1d), [`c334823`](https://github.com/nodejs/doc-kit/commit/c334823a1ee7c1dc4642fa1b0dad90912de22f17), [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5), [`740b613`](https://github.com/nodejs/doc-kit/commit/740b613ded7326eada843c34809ea128c6a9d7b5), [`43673d1`](https://github.com/nodejs/doc-kit/commit/43673d1785642cd26a3c6b5406a34d9eea42c68d), [`bfa8f0e`](https://github.com/nodejs/doc-kit/commit/bfa8f0e3bb49cba6bcbe780a61caf3e785bcb23b), [`ca36039`](https://github.com/nodejs/doc-kit/commit/ca3603916bee58fb80c1ea3a2e0023c13903fc63)]:
  - @doc-kit/generator-react@0.1.0
  - @node-core/doc-kit-legacy@1.0.0
  - @node-core/doc-kit@2.0.0

## 1.4.3

### Patch Changes

- [#905](https://github.com/nodejs/doc-kit/pull/905) [`f214a00`](https://github.com/nodejs/doc-kit/commit/f214a009d5ceadddc2a3b8d83b94eb070eb6e790) Thanks [@avivkeller](https://github.com/avivkeller)! - Allow for the specification of dynamically generated configuration values

## 1.4.2

### Patch Changes

- [#855](https://github.com/nodejs/doc-kit/pull/855) [`d7bdf39`](https://github.com/nodejs/doc-kit/commit/d7bdf39cc60852aaec42b6846fbacb89aecf3eec) Thanks [@bmuenzenmeyer](https://github.com/bmuenzenmeyer)! - Adopt Changesets for releases: versioning and publishing are now driven by changeset files, which
  produce a `CHANGELOG.md`, git tags, and GitHub Releases.

- [#895](https://github.com/nodejs/doc-kit/pull/895) [`9d7ce14`](https://github.com/nodejs/doc-kit/commit/9d7ce14c0fa11ee34b475cb5a752ce7e2cd44cb2) Thanks [@avivkeller](https://github.com/avivkeller)! - Avoids directly mutating the AST in `legacy-json`, as to ensure future generators do not run with a input different than they expect.
