# AGENTS.md

This file holds what an agent needs that the project's own documentation
doesn't say. Read the documentation it points to before working in that area;
none of it is repeated here.

## Project overview

doc-kit parses Markdown and MDX once into typed API entries, then runs
generators that each write one output (a website, JSON, `llms.txt`, man
pages). It is a pnpm workspace of plain ES modules (`.mjs`, `.jsx`) typed
with JSDoc and `types.d.ts` files. There is no build step: `src/` is what
runs and what is published.

Read first:

- [CONTRIBUTING.md](CONTRIBUTING.md): setup, repository layout, running the
  tool on the Node.js docs, test layout, e2e tests, changesets, releases.
- [docs/creating-generators.md](docs/creating-generators.md): the generator
  API (worker threads, streaming, dependents, incremental builds), and
  [adding a built-in generator](docs/creating-generators.md#adding-a-built-in-generator).
- [docs/contributing/commands.md](docs/contributing/commands.md) and
  [docs/contributing/comparators.md](docs/contributing/comparators.md): CLI
  commands, and the output comparison CI posts on pull requests.
- [docs/configuration.md](docs/configuration.md): how options are found and
  merged.

Directory and package names differ: `packages/react` is
`@doc-kit/generator-react`, and `packages/node` is `@node-core/doc-kit`.
Changesets and `pnpm --filter` take the package name; commit scopes take the
directory.

## Build and test commands

- Install: `pnpm install` (Node.js version in `.nvmrc`; never npm or yarn)
- All checks, as CI runs them; each takes seconds:
  `node --run lint && node --run format:check && node --run typecheck && node --run knip && node --run test`
- Fix what can be fixed: `node --run lint:fix && node --run format`
- One test file: `node --test --experimental-test-module-mocks <file>`
- Update snapshots: `node --run test:update-snapshots`, then read the diff
- The CLI from source: `node --run run -- generate -t <target> -i <input>`
- The documentation site, into `www/out/`: `node --run build:site`

Run all the checks before finishing, and `build:site` too after editing
Markdown, a README or `www/`: broken links and MDX only fail there.
`docs/showcase/` is a small input that exercises most features when no
Node.js checkout is at `../node`.

## Code style

`.oxlintrc.json` and `.oxfmtrc.json` are the rules, and warnings fail. The
ones worth knowing before writing code:

- Every function, method and class in `packages/*/src` and `packages/*/bin`
  has JSDoc, arrow functions included. Types are JSDoc that refers to the
  `types.d.ts` beside the code; there is no TypeScript source.
- In `packages/core/src`, import through the `#` subpaths in its
  `package.json` (`#utils/*`, `#generators/*`, …) instead of `../../`.
- No re-exports. `ALL_CAPS` exports belong in a `constants.mjs`.
- Log with `@doc-kit/core/logger/index.mjs`, never `console`, in `packages/`.
- `packages/react/src/html/ui/` runs in the browser: no `node:` imports.

Expected in review, and not checked by any tool:

- Use an installed dependency (`unist-util-visit`, `unist-util-select`,
  `semver`, …) rather than writing a helper for what it does.
- Add only what the change needs: no speculative options, exports or
  compatibility shims.
- Fix the design that caused a bug rather than adding a special case.
- Comments explain why, in plain sentences.
- `packages/core` never imports `react` or `node` statically: generators
  refer to each other by import specifier, and
  `packages/core/src/generators/index.mjs` stays a lookup table.
- In the website, build-time data reaches components through the exports of
  `#theme/config`, not through props injected into the AST. Take UI
  primitives from `@node-core/ui-components`.

## Testing instructions

- Add or update tests with every change in behaviour; a bug fix comes with a
  test that fails without it.
- Only `packages/*/src` and `scripts` are tested, so logic goes in `src/`,
  not in `packages/cli/bin`.
- Test what this project owns. Don't test that a dependency does what it
  documents.
- Generator output is consumed by nodejs.org and other sites. A change to
  URLs, file names, heading anchors or JSON shape is breaking even when the
  tests pass, and CI's comparison comment on the pull request will show it.
- Don't pass a check by weakening it: no new lint disables or `knip.jsonc`
  ignores, and no deleted tests, without saying so.

## Documentation

- `www/content/` is assembled by `scripts/build-docs-content.mjs` from
  `docs/`, `www/pages/`, the package READMEs and the README beside each
  generator. Edit those sources.
- Links in `docs/` follow that assembled layout, not the repository's: from
  `docs/cli.md`, a generator's page is `./generators/html.md` and a
  package's is `./packages/cli.md`. Link to other repository files with full
  GitHub URLs.
- Package and generator READMEs are also read on npm, so they link to the
  site with absolute `https://doc-kit.nodejs.org/…` URLs.
- Document a change in the same pull request: a generator's options in its
  README, global options in `docs/configuration.md`, CLI flags in
  `docs/cli.md` and in the `--help` output quoted in the root `README.md`.
- A change to the Markdown format changes `docs/specification.md` and its
  version.

## Generated files

Regenerate these; don't edit them.

| File                                                      | Regenerate with                        |
| --------------------------------------------------------- | -------------------------------------- |
| `packages/core/src/generators/json/generated/schema.d.ts` | `node scripts/generate-json-types.mjs` |
| `packages/core/src/generators/metadata/maps/mdn.json`     | `node scripts/update-type-map.mjs`     |
| `**/*.snapshot`                                           | `node --run test:update-snapshots`     |
| `www/theme/benchmarks.json`                               | `node scripts/benchmark.mjs`           |
| `packages/*/CHANGELOG.md`, `version` in `package.json`    | The release workflow                   |

When `json/schema.json` changes, bump its `version` and `$id`,
`SCHEMA_VERSION` in `json/constants.mjs`, and the `$id` of
`json-all/schema.json` together.

## Commit and pull request instructions

- Conventional Commits, which the squashed pull request title follows too:
  `type(scope): summary`. The scope is a package directory (`core`, `react`,
  `node`, `cli`, `typedoc`), left out when a change spans several. A breaking
  change takes `!`, as in `fix(core)!: …`.
- End the message of every commit you wrote or helped write with an
  `Assisted-by` trailer naming your model, and no `Co-authored-by` for
  yourself:

  ```
  Assisted-by: <Model name and version> <vendor's no-reply address>
  ```

- A change to what a published package does needs a changeset. Write
  `.changeset/<kebab-name>.md` directly rather than running the interactive
  `node --run changeset`:

  ```md
  ---
  '@doc-kit/core': patch
  ---

  `metadata` keeps the text of headings that contain inline code.
  ```

  List every package whose published code changed. The summary is the
  changelog entry: say what a user of the package sees. A breaking change
  starts with `**BREAKING:**` and says what to change.

- Keep pull request descriptions short and plain, in the shape of
  `.github/PULL_REQUEST_TEMPLATE.md`. Leave a section empty when there is
  nothing to say in it: "Validation" is for how a reviewer can tell the
  change works, not for reporting that the checks pass or that no changeset
  was needed.
- Don't push, open or edit pull requests, or post comments, unless asked to.

## Security considerations

- Never publish or deploy (`release`, `changeset:version`, `deploy:site`,
  `preview:site`): CI does both.
- Add a dependency to the package that imports it, not to the root.
  `pnpm-workspace.yaml` rejects versions published in the last three days
  and blocks dependency build scripts; don't loosen either.
- In workflows, keep actions pinned to a full commit SHA with the version in
  a comment, and `permissions` minimal. zizmor checks both.
