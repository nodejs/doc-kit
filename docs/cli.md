# CLI

The `doc-kit` command builds your docs with `doc-kit generate`, and shows
them as you write with `doc-kit dev`. It comes from the
[`@doc-kit/cli`](./packages/cli.md) package; install it in your project as
shown in [Getting started](./getting-started.md), then run it with `npx`:

```bash
npx @doc-kit/cli [command] [options]
```

`npx @doc-kit/cli --help` lists the commands, and
`npx @doc-kit/cli generate --help` the options of one.

## `doc-kit generate`

Runs the generators and writes their output. It needs at least one target
and an input, from flags or a [configuration file](#configuration-files):

```bash
npx @doc-kit/cli generate -t html -t orama-db -i "docs/**/*.md" -o out
```

Quote glob patterns, so they reach doc-kit as written instead of being
expanded by your shell. Options that take a list accept several values after
one flag (`-t html orama-db`) or the flag repeated (`-t html -t orama-db`).
Each option except `--config-file` sets the configuration key named in
parentheses.

- `-t, --target <name...>` {string[]} Generators to run (`target`): built-in
  names, such as `html` or `orama-db`, or the import specifier or path of a
  [custom generator](./creating-generators.md). The
  [generators overview](./generators.md) lists the built-in ones and the
  package each comes from.
- `-i, --input <patterns...>` {string[]} Glob patterns of the files to read
  (`global.input`).
- `--ignore <patterns...>` {string[]} Glob patterns of files to leave out
  (`global.ignore`).
- `-o, --output <dir>` {string} Directory to write the output to
  (`global.output`).
- `--config-file <path>` {string} Path of the configuration file to load,
  instead of searching the working directory for one.
- `-v, --version <semver>` {string} Version of the project being documented
  (`global.version`), coerced to semver, so `22` means `22.0.0`.
  **Default:** the version of Node.js running doc-kit.
- `-c, --changelog <url>` {string} URL or path of a changelog in the format of
  Node.js's `CHANGELOG.md`, which the version selector is built from
  (`global.changelog`). Without one, the output covers a single version.
- `--index <url>` {string} URL or path of an `index.md` whose list of links
  (`* [Title](file.md)`) sets the order of the documents in the JSON bundle
  (`global.index`).
- `--git-ref <ref>` {string} Git branch, tag, or commit that links into your
  repository point to, such as edit links and the JSON output's source URLs
  (`global.ref`). The website's source code links follow
  [`jsx-ast.ref`](./generators/jsx-ast.md#configuring) instead, which defaults
  to `'main'` and is set in a configuration file. **Default:** `'HEAD'`.
- `--type-map <url>` {string} URL or path of a JSON file mapping type names to
  the URLs documenting them, used to link types (`metadata.typeMap`).
- `--minify` {boolean} Minify the output (`global.minify`). **Default:**
  `false`.
- `-p, --threads <n>` {number} Worker threads to use, at least 1 (`threads`).
  **Default:** the number of CPUs, up to 6 (`1` on riscv64).
- `--chunk-size <n>` {number} Items each worker processes per task, at least 1
  (`chunkSize`). **Default:** `4`.
- `--experimental-incremental` {boolean} Reuse the previous build's output,
  rebuilding only what changed (`experimentalIncremental`). **Default:**
  `false`. **Experimental.**

```bash
# Build everything the configuration file describes
npx @doc-kit/cli generate

# Build only the JSON output, minified, into dist/json
npx @doc-kit/cli generate -t json -o dist/json --minify
```

When something fails, doc-kit logs the error and exits with code 1, so a
broken build also fails your CI job.

## `doc-kit dev`

Serves your site at <http://localhost:3000> while you work on it, and updates
the browser as you edit:

```bash
npx @doc-kit/cli dev [options]
```

It reads your configuration file as `doc-kit generate` does, but doesn't write
the site: pages are rendered when you open them. When a file can't be built, the
browser shows why until you fix it.

It watches the working directory, along with the directories of your `input`. It
leaves out `node_modules`, the output directory, logs, temporary files, and
anything whose name starts with a dot, except for `.env` files. Editing a
Markdown file only builds that file's pages again, and editing anything else,
such as a component or a stylesheet, bundles the site again. Restart `dev`
after changing the configuration, a local generator or parser, or the
changelog, `index.md` or type map it names.

`dev` only serves the [`html`](./generators/html.md) target, and those adding pages
to it, such as `section-pages`. It skips the others, so the site has no search
box, nor links to the pages' JSON.

It takes these options, plus those of [`doc-kit generate`](#doc-kit-generate).
`--output`, `--minify` and `--experimental-incremental` have no effect, as
nothing is written:

- `--port <n>` {number} Port to serve on; `0` picks a free one. **Default:**
  `3000`.
- `--host <host>` {string} Host to listen on. **Default:** `'localhost'`.

```bash
npx @doc-kit/cli dev -t html -i "docs/**/*.md"
```

> [!WARNING]
> The dev server is for local use only: don't expose it to other machines. To
> publish, see [Publishing your docs](./publishing.md).

## Global options

These work with every command, before or after its name:

- `--log-level <level>` {string} Log only messages at this level or above:
  `debug`, `info`, `warn`, `error`, or `fatal`. **Default:** `'info'`.

```bash
npx @doc-kit/cli generate --log-level debug
```

## Configuration files

Everything the `generate` flags set can also live in a
[configuration file](./configuration.md), along with what they don't cover,
such as generator options and presets. Flags win over the
file; see [Precedence](./configuration.md#precedence).
