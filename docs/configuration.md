# Configuration

A configuration file holds everything `doc-kit generate` needs: the targets
to build, where your sources are, and options for each generator, including
the ones no CLI flag covers, such as presets and Markdown syntax. With one in
place, `npx @doc-kit/cli generate` needs no flags at all. This page documents where
doc-kit finds the file, every key it takes, and how it combines with presets
and flags.

The smallest configuration names the generators to run and the files to read.
doc-kit needs both, from the file or from flags:

```mjs displayName="doc-kit.config.mjs"
export default {
  target: ['html'],
  global: {
    input: ['docs/**/*.md'],
    output: 'out',
  },
};
```

```yaml displayName=".doc-kitrc.yml"
target:
  - html
global:
  input:
    - 'docs/**/*.md'
  output: out
```

```json displayName="package.json"
{
  "name": "my-library",
  "doc-kit": {
    "target": ["html"],
    "global": {
      "input": ["docs/**/*.md"],
      "output": "out"
    }
  }
}
```

## Where configuration lives

doc-kit looks for configuration in the working directory with
[cosmiconfig](https://github.com/cosmiconfig/cosmiconfig). It takes the first
of these it finds, and doesn't look in parent directories:

1. A `doc-kit` key in `package.json`.
2. `.doc-kitrc`, which holds YAML or JSON, or `.doc-kitrc` with a `.json`,
   `.yaml`, `.yml`, `.js`, `.ts`, `.cjs`, or `.mjs` extension.
3. The same files in a `.config/` directory, without the leading dot, such as
   `.config/doc-kitrc.json`.
4. `doc-kit.config.js`, `.ts`, `.cjs`, or `.mjs`.

To skip the search, pass `--config-file <path>` to load one file, relative to
the working directory.

JavaScript files default-export the configuration (or assign it to
`module.exports`). TypeScript files work the same way: Node.js strips their
types as it loads them, so they can use type annotations and other erasable
syntax, but not features such as enums. JSON and YAML files hold the object
directly.

> [!IMPORTANT]
> Paths in your configuration, such as `input`, `output`, and generator
> options like `templatePath`, are relative to the working directory, not to
> the configuration file. The exceptions are `extends` and the modules of `parser`,
> which resolve from the file that sets them. To run doc-kit from another
> directory with `--config-file`, make the paths absolute, for example with
> `import.meta.dirname`.

## A complete example

```mjs displayName="doc-kit.config.mjs"
/** @type {import('@doc-kit/core/utils/configuration/types').Configuration} */
export default {
  // The generators to run
  target: ['html', 'orama-db', 'sitemap'],

  // Options every generator shares
  global: {
    project: 'My Library',
    version: '2.1.0',
    repository: 'my-org/my-library',
    baseURL: 'https://my-library.dev/docs',
    input: ['docs/**/*.md'],
    ignore: ['docs/drafts/**'],
    output: 'out',
    minify: true,
  },

  // How the work is spread across threads
  threads: 2,

  // Options of one generator, under its name
  html: {
    title: '{project} {version} docs',
  },

  metadata: {
    typeMap: 'docs/type-map.json',
  },
};
```

The configuration object takes these top-level keys:

| Key                                | What it holds                          | Reference                               |
| ---------------------------------- | -------------------------------------- | --------------------------------------- |
| `target`                           | The generators to run                  | [Targets](#targets)                     |
| `global`                           | Options every generator shares         | [Global options](#global-options)       |
| `threads`, `chunkSize`             | How the work is spread across threads  | [Execution options](#execution-options) |
| A generator's name, such as `html` | Options of that generator alone        | [Generator options](#generator-options) |
| `extends`                          | Presets your configuration builds upon | [Extending presets](#extending-presets) |

## Targets

- `target` {string|string[]} The generators to run: built-in names, such as
  `html`, `orama-db`, or `json` (see the
  [generators overview](./generators.md)), or the import specifier or path of
  a [custom generator](./creating-generators.md). A path must be absolute or
  start with `.`, and resolves against the working directory. The stages a
  target depends on run without being listed.

## Global options

Options under `global` apply to every generator. A generator's own section
can override any of them for that generator alone; see
[Generator options](#generator-options).

- `input` {string[]} Glob patterns of the files to read: Markdown and MDX, and
  `.js` files for generators that parse JavaScript. Always an array, even for
  a single pattern. Required, here or with `--input`.
- `ignore` {string|string[]} Glob patterns of files to leave out of `input`.
- `output` {string} Directory to write to.
- `project` {string} The project's name, used in titles, logos, and templated
  text. **Default:** the `name` in the working directory's `package.json`, or
  `'API Docs'`.
- `version` {string} Version of the project being documented, coerced to
  semver, so `'2'` means `2.0.0`. **Default:** the version of Node.js running
  doc-kit.
- `repository` {string} GitHub repository as `owner/name`, used for source
  links and the repository link in the site's navigation bar. Without one,
  that link is left out.
- `ref` {string} Git branch, tag, or commit that links into the repository
  point to, such as edit links. The site's source links follow `jsx-ast.ref`
  instead, which defaults to `'main'` (see [Precedence](#precedence)).
  **Default:** `'HEAD'`.
- `baseURL` {string} URL the docs are published at, without a trailing slash,
  such as `'https://my-library.dev/docs'`. Generators build absolute URLs from
  it, such as those in the sitemap and `llms.txt`. It must be a string: the
  configuration is copied to worker threads, which can't receive a `URL`
  object.
- `minify` {boolean} Minify the output where the generator supports it, such
  as HTML pages, JSON files, and the search index. **Default:** `false`.
- `changelog` {string|Array} Release history for the site's version selector:
  the path or URL of a changelog in the format of Node.js's `CHANGELOG.md`, or,
  in a JavaScript file, an array of `{ version, isLts, isCurrent }` entries
  with `SemVer` versions. See
  [Publishing several versions](./publishing.md#publishing-several-versions).
  **Default:** `[]`, which builds a single version without a selector.
- `index` {string|Array} The path or URL of an `index.md` whose links
  (`* [Title](file.md)`) set the order of the documents in the JSON bundle,
  or, in a JavaScript file, the parsed list of `{ section, api }` objects.
- `pathsToCopy` {Array} Files and directories the `html` generator copies into
  the output directory. A string copies that path under its own name; an
  object maps source paths to destinations inside the output, such as
  `{ 'docs/images': 'images' }`. Paths that don't exist are skipped.
  **Default:** `['assets', 'public', 'static']`.
- `parser` {Object|string} How Markdown is parsed: options for satteri, or a
  module with a parser of your own. See [Markdown parser](#markdown-parser).

## Execution options

These sit at the top level, next to `target` and `global`:

- `threads` {number} Worker threads to process with, at least 1. With `1`,
  everything runs on the main thread. **Default:** the number of CPUs, up to
  6 (`1` on riscv64).
- `chunkSize` {number} Items each worker processes per task, at least 1.
  **Default:** `10`.
- `discardResults` {boolean} Keep none of the requested generators' results,
  so each can be let go as soon as it's produced. `doc-kit generate` and
  `doc-kit preview` set it. **Default:** `false`.
- `experimentalIncremental` {boolean} Reuse the previous build's output,
  rebuilding only what changed and removing the files whose sources are gone.
  The state is stored in `<output>/.doc-kit/`, which shouldn't be deployed.
  Delete it after editing a local generator or parser, as those changes
  aren't detected. **Default:** `false`. **Experimental.**

Each worker's heap is limited to 512 MB. If a build runs out of memory, lower
`threads`, or raise the limit by running Node.js with `--max-old-space-size`,
directly or through `NODE_OPTIONS`.

## Generator options

Each generator reads its options from the section named after it, which for
built-in generators is the target name. Each generator's page, linked from the
[generators overview](./generators.md), lists its options.
`metadata.typeMap`, in the complete example above, is the
[type map](./writing-docs.md#the-type-map).

A section also takes any global option, which then applies to that generator
alone.

```mjs displayName="doc-kit.config.mjs"
export default {
  global: {
    minify: true,
  },

  // Keep the search index readable
  'orama-db': {
    minify: false,
  },
};
```

Several options are templates: `{name}` is replaced by the configuration value
of that name, such as `{project}`, `{version}`, or `{baseURL}`, and
`{name|fallback}` uses `fallback` when the value isn't set. Each generator's
page lists the placeholders it adds, such as `{path}`.

## Markdown parser

Documents are parsed, and rendered on the site, with
[satteri](https://satteri.bruits.org/). `parser` has its options:

- `features` {Object} Syntax to support besides GFM, such as `math`,
  `directive`, or `definitionList`: any of
  [satteri's features](https://satteri.bruits.org/docs/features/) but
  `frontmatter` and `rawHtml`, which doc-kit sets.
- `mdastPlugins` {Array}
  [Plugins](https://satteri.bruits.org/docs/plugins/) for the Markdown of
  documents, in the order they run. Every output has their changes.
- `hastPlugins` {Array} Plugins for the HTML of the site's pages.

```mjs displayName="doc-kit.config.mjs"
export default {
  global: {
    parser: {
      features: { math: true },
      mdastPlugins: ['./katex.mjs'],
      hastPlugins: ['./lazy-images.mjs'],
    },
  },
};
```

Plugins are package names, or paths relative to the file that sets them, as each
worker thread imports them itself. Their modules default-export them:

```mjs displayName="lazy-images.mjs"
export default {
  name: 'lazy-images',
  element: {
    filter: ['img'],
    visit(node, context) {
      context.setProperty(node, 'loading', 'lazy');
    },
  },
};
```

- To choose how the site renders a node, set its
  [`data.hName`, `data.hProperties`, and `data.hChildren`](https://github.com/syntax-tree/mdast-util-to-hast#fields-on-nodes).
- `mdastPlugins` run twice on Markdown that has types, such as `{string}`. When
  one replaces a paragraph, heading, or table cell, give the new node the
  `position` of the old one, or its types stay plain text.
- `hastPlugins` see code blocks and signatures as the components they already
  are, such as `<CodeBox>`. To change code, use
  [Shiki transformers](#code-highlighting).

### Math

`features.math` shows math as its source. To render it with
[KaTeX](https://katex.org/), use this plugin, and add
`node_modules/katex/dist/katex.min.css` to
[`html.stylesheets`](./generators/html.md):

```mjs displayName="katex.mjs"
import katex from 'katex';

const render = (node, context) => {
  const displayMode = node.type === 'math';
  const value = katex.renderToString(node.value, { displayMode });

  context.setField(node, 'data', {
    hName: displayMode ? 'div' : 'span',
    hChildren: [{ type: 'html', value }],
  });
};

export default { name: 'katex', math: render, inlineMath: render };
```

### Plugins for unified

- remark plugins run in [a parser of your own](#a-parser-of-your-own).
- rehype plugins don't run, including those from npm. Rewrite them as
  `hastPlugins`.
- recma plugins have no replacement.

### A parser of your own

To parse documents with something else, set `parser` to a module instead. It
default-exports a function that takes the source of a document and returns an
[mdast](https://github.com/syntax-tree/mdast) tree, or a promise of one. Its
second argument has the `path` of the file, and `mdx`, which is `true` for MDX.
For example, to use remark plugins:

```mjs displayName="parser.mjs"
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';

const markdown = unified().use(remarkParse).use(remarkGfm).use(remarkMath);
const mdx = markdown().use(remarkMdx);

export default (source, options) => {
  const processor = options.mdx ? mdx : markdown;

  return processor.run(processor.parse(source));
};
```

- Keep the `position` of nodes. doc-kit uses it to find types, such as
  `{string}`, and parses Markdown that has any twice.
- `json` and `llms-txt-full` fail on nodes satteri doesn't have. If you use them,
  return `html` nodes instead, with the source as their `value`.
- Pages are still rendered with satteri. To use `hastPlugins` too, set them in
  `jsx-ast.parser`, which replaces `global.parser` for that generator.

## Code highlighting

`jsx-ast` highlights code with [Shiki](https://shiki.style/), in every language
Shiki bundles, loading each one the first time code uses it. Code in a language
it doesn't know is shown as plain text. Its `shiki` option configures it:

- `langs` {Array} More languages: grammars, or modules default-exporting a
  grammar or a list of them.
- `langAlias` {Object} More names for languages, such as `{ conf: 'ini' }`. An
  alias leads to the language it names, or on to the one that language is an
  alias of. By default, JavaScript (`javascript`, `js`, `mjs`, `cjs`) is
  highlighted with TypeScript's grammar, and C++ (`cpp`, `c++`) with C's, as
  every grammar takes its own memory on each thread. Aliases take precedence:
  `{ cpp: 'cpp', 'c++': 'cpp' }` highlights C++ with its own grammar, and a
  grammar in `langs` for one of these languages needs an alias to it.
- `themes` {Object} The themes code is shown in. **Default:**
  `github-light-default` and a higher-contrast `nord`. If you set only
  one, code is always shown in it.
  - `light` {string|Object} The light theme: the name of a theme Shiki
    bundles, a module default-exporting a theme, or a theme.
  - `dark` {string|Object} The dark theme, in the same forms.
- `transformers` {Array} Modules default-exporting
  [Shiki transformers](https://shiki.style/guide/transformers), or lists of
  them. They see the language code is highlighted as (`options.lang`), such as
  `typescript` for `mjs`.

The modules in these options are paths relative to the working directory, or
URLs, such as the ones `import.meta.resolve()` returns:

```mjs displayName="doc-kit.config.mjs"
export default {
  'jsx-ast': {
    shiki: {
      langAlias: { conf: 'ini' },
      themes: { light: 'github-light', dark: 'github-dark' },
      transformers: [import.meta.resolve('./shiki-transformers.mjs')],
    },
  },
};
```

## Extending presets

- `extends` {string|string[]} Presets to build your configuration on. A preset
  is a JavaScript module whose default export is a configuration object, so a
  team can share one as a package. Each entry is an import specifier or a path
  relative to the configuration file. Later presets win over earlier ones, and
  your own values win over all of them.

```mjs displayName="doc-kit.config.mjs"
export default {
  // Build the docs the way nodejs.org does — branding, URL layouts,
  // and release history included
  extends: '@node-core/doc-kit/config',

  html: {
    // Your own values still win over the preset
    title: '{project} {version} API Reference',
  },
};
```

The modules of a preset's `parser` resolve from the preset's own file. A preset's
own `extends` isn't followed.

The built-in defaults are project-neutral: no repository, site URL, release
history, or branding is assumed. The `@node-core/doc-kit/config` preset, from
the [`@node-core/doc-kit`](./packages/node.md) package, opts back into
everything Node.js-specific; install that package to use it.

## Precedence

When more than one source sets a value, the first of these wins:

1. CLI flags.
2. The configuration file.
3. Presets from `extends`, later ones first.
4. Built-in defaults.

Objects merge key by key. Arrays and other values replace the value beneath
them instead of adding to it, so `--input` replaces the configured `input`,
and a file's `jsx-ast.shiki.transformers` replaces a preset's list.

Each generator then reads its own section and takes from `global` only the
keys that section doesn't set. A generator's built-in defaults count as set:
`jsx-ast` defaults `ref` to `'main'`, so the site's source links point at
`main` unless you set `jsx-ast.ref`, whatever `global.ref` or `--git-ref`
says.

## CLI flags

Each [`doc-kit generate`](./cli.md#doc-kit-generate) flag sets one
configuration key, and wins over the file. The [CLI reference](./cli.md)
names the key next to each flag.
