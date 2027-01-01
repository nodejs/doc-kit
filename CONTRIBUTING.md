# `doc-kit` Contributing Guide

Thank you for your interest in contributing to the `doc-kit` project! We welcome contributions from everyone, and we appreciate your help in making this project better.

## Table of Contents

- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Setting Up Your Development Environment](#setting-up-your-development-environment)
  - [Running the Tool Locally](#running-the-tool-locally)
- [Development Workflow](#development-workflow)
  - [Making Changes](#making-changes)
  - [Adding a Changeset](#adding-a-changeset)
  - [Submitting Your Changes](#submitting-your-changes)
- [Writing Tests](#writing-tests)
  - [Test File Organization](#test-file-organization)
  - [Writing Test Code](#writing-test-code)
    - [Use Node.js Built-in Test Runner](#use-nodejs-built-in-test-runner)
    - [Test Structure](#test-structure)
    - [Best Practices](#best-practices)
    - [Example Test File](#example-test-file)
  - [Running Tests](#running-tests)
  - [End-to-End Tests](#end-to-end-tests)
- [Benchmarks](#benchmarks)
- [Code Quality](#code-quality)
  - [Linting and Formatting](#linting-and-formatting)
  - [Pre-commit Hooks](#pre-commit-hooks)
- [Releasing](#releasing)
- [Commit Guidelines](#commit-guidelines)
- [Developer's Certificate of Origin 1.1](#developers-certificate-of-origin-11)

## Getting Started

The steps below will give you a general idea of how to prepare your local environment for the `doc-kit` project and general steps for getting things done and landing your contribution.

### Prerequisites

- Node.js (the version in the [`.nvmrc` file](/.nvmrc))
- [pnpm][]
- [Git][]
- A GitHub account

### Setting Up Your Development Environment

1. **Fork the repository**

   Click the fork button in the top right, or the link in this paragraph, to clone the [Node.js `doc-kit` Repository](https://github.com/nodejs/doc-kit/fork)

2. **Clone your fork**

   ```bash
   git clone git@github.com:<YOUR_GITHUB_USERNAME>/doc-kit.git # SSH
   git clone https://github.com/<YOUR_GITHUB_USERNAME>/doc-kit.git # HTTPS
   gh repo clone <YOUR_GITHUB_USERNAME>/doc-kit # GitHub CLI
   ```

3. **Navigate to the project directory**

   ```bash
   cd doc-kit
   ```

4. **Set up upstream remote**

   ```bash
   git remote add upstream git@github.com:nodejs/doc-kit # SSH
   git remote add upstream https://github.com/nodejs/doc-kit # HTTPS
   gh repo sync nodejs/doc-kit # GitHub CLI
   ```

5. **Install dependencies**

   ```bash
   pnpm install
   ```

### Repository Layout

This repository is a [pnpm][] workspace. The root package is private and
holds the shared tooling (linting, formatting, tests, changesets); every
published package lives under `packages/`:

- `packages/cli`: [`@doc-kit/cli`](packages/cli) — the doc-kit command-line interface
- `packages/core`: [`@doc-kit/core`](packages/core) — the doc-kit engine
- `packages/node`: [`@node-core/doc-kit`](packages/node) — the Node.js-specific generators
- `packages/react`: [`@doc-kit/generator-react`](packages/react) — the React/JSX-based generators
- `packages/typedoc`: [`@doc-kit/typedoc`](packages/typedoc) — the TypeDoc plugin writing API references as doc-kit Markdown

Everything else at the root supports the repo rather than shipping to npm:
`docs/` (the authored guides and reference docs, plus the illustrations in
`docs/diagrams/`), `www/` (the documentation site: its configuration, its theme
in `www/theme/`, site-only pages such as the home page in `www/pages/`, public
files in `www/public/`, and the gitignored build artifacts in `www/content/`
and `www/out/`), `scripts/` (build and comparison helpers), and `e2e/`
(Playwright tests).

Contributor-facing deep dives — [creating CLI
commands](docs/contributing/commands.md) and [creating
comparators](docs/contributing/comparators.md) — live under
`docs/contributing/`; the rest of `docs/` is user-facing.

### Running the Tool Locally

`doc-kit` generates documentation from the Markdown API docs in the [Node.js repository](https://github.com/nodejs/node). To run the tool locally, you need a copy of those source files.

1. **Get the Node.js API docs (sparse checkout)**

   You only need a few directories from the Node.js repo. A sparse checkout avoids downloading the entire repository:

   ```bash
   git clone --depth 1 --sparse https://github.com/nodejs/node.git ../node
   cd ../node
   git sparse-checkout set doc/api lib CHANGELOG.md
   cd ../doc-kit
   ```

2. **Run the tool against a single file**

   For fast iteration during development, target a single Markdown file instead of all API docs:

   ```bash
   node packages/cli/bin/cli.mjs generate \
     -t html \
     -i ../node/doc/api/fs.md \
     -o out \
     --index ../node/doc/api/index.md \
     -c ../node/CHANGELOG.md
   ```

   `-i` (input) and `-t` (target generator) are required, here or in a [configuration file](docs/configuration.md): without them the tool stops with an error saying so. `-o` (output directory) defaults to `./out`.

3. **Preview the generated output**

   ```bash
   node packages/cli/bin/cli.mjs preview
   ```

   `preview` serves the existing output directory (`./out` by default) at
   `http://localhost:3000`. Passing any `generate` option but
   `--output` makes it build first — for example, the command in step 2 with `generate` swapped for
   `preview` rebuilds and then serves. It doesn't watch for changes, so run
   it again after editing.

4. **Use debug logging**

   Add `--log-level debug` before the `generate` subcommand to see the full pipeline trace:

   ```bash
   node packages/cli/bin/cli.mjs --log-level debug generate -t html -i ../node/doc/api/fs.md -o out
   ```

> [!TIP]
> See the [README](README.md) for the full list of available generators and CLI options.

## Development Workflow

### Making Changes

1. **Create a new branch for your work**

   ```bash
   git checkout -b <name-of-your-branch>
   ```

2. **Perform your changes**

   Make your code changes, add features, fix bugs, or improve documentation.

3. **Keep your branch up-to-date**

   ```bash
   git fetch upstream
   git merge upstream/main
   ```

4. **Test your changes**

   ```bash
   node --run test
   node --run test:coverage # To check code coverage
   ```

5. **Check code quality**

   ```bash
   node --run format:check
   node --run lint
   node --run typecheck
   node --run knip # To find unused files, dependencies and exports
   ```

### Adding a Changeset

This project uses [Changesets][] to manage versioning, the changelog, and npm releases. Any change
that affects published behaviour should include a changeset so it shows up in `CHANGELOG.md` and
triggers a release.

1. **Create a changeset**

   ```bash
   node --run changeset
   ```

   You'll be prompted for the bump type and a short summary:
   - **patch** — bug fixes and other backwards-compatible changes
   - **minor** — new, backwards-compatible features
   - **major** — breaking changes

   The summary becomes the changelog entry, so write it for users of the package.

2. **Commit the generated file**

   This writes a Markdown file under `.changeset/`. Commit it alongside your code changes so it
   lands with your Pull Request.

> [!NOTE]
> Changes that don't affect the published package (e.g. tests, CI, or internal docs) don't need a
> changeset. See [Releasing](#releasing) for what happens to changesets after they're merged.

### Submitting Your Changes

1. **Add and commit your changes**

   ```bash
   git add .
   git commit -m "describe your changes"
   ```

2. **Push to your fork**

   ```bash
   git push -u origin <name-of-your-branch>
   ```

3. **Create a Pull Request**

   Go to your fork on GitHub and create a Pull Request to the main repository.

> [!IMPORTANT]
> Before committing and opening a Pull Request, please go through our [Commit Guidelines](#commit-guidelines) and ensure your code passes all tests and quality checks.

## Writing Tests

Testing is a crucial part of maintaining code quality and ensuring reliability. All contributions should include appropriate tests.

### Test Coverage

- **The project is required to keep 80% coverage minimum**, which [Codecov][] checks on every Pull Request
- **Contributors are encouraged to strive for 95-100% coverage**
- New features and bug fixes should include corresponding tests
- Tests should cover both happy path and edge cases

### Test File Organization

Tests should be organized to mirror the source code structure. The paths below
are relative to the package the source file lives in (e.g. `packages/core`):

- For a source file at `/src/index.mjs`, create a test file at `/src/__tests__/index.test.mjs`
- For a source file at `/src/utils/parser.mjs`, create a test file at `/src/utils/__tests__/parser.test.mjs`
- Test files should use the `.test.mjs` extension

- For a fixture used in `/src/__tests__/some.test.mjs`, place the fixture at `/src/__tests__/fixtures/some-fixture.mjs`.
- When fixtures are used in multiple tests, place them in the test directory of the closest shared ancestor. For instance, if a fixture is used by both `/src/__tests__/some.test.mjs`, and `/src/utils/__tests__/parser.test.mjs`, the fixture belongs in `/src/__tests__/fixtures/`.

### Writing Test Code

Tests should follow these guidelines:

#### Use Node.js Built-in Test Runner

```javascript
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
```

#### Test Structure

Use `describe` and `it` syntax for organizing tests:

```javascript
describe('MyModule', () => {
  describe('myFunction', () => {
    it('should return expected result for valid input', () => {
      // Test implementation
      assert.strictEqual(actual, expected);
    });

    it('should throw error for invalid input', () => {
      assert.throws(() => {
        // Code that should throw
      });
    });
  });
});
```

#### Best Practices

- **Use strict assertions**: Always use `node:assert/strict` over `node:assert`.
- **Focused testing**: Tests should ideally only test the specific file they are intended for
- **Use mocking**: Mock external dependencies to isolate the code under test
- **Code splitting**: Encourage breaking down complex functionality for easier testing

#### Example Test File

```javascript
// tests/index.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { myFunction } from '../index.mjs';

describe('index.mjs', () => {
  describe('myFunction', () => {
    it('should process valid input correctly', () => {
      const input = 'test input';
      const result = myFunction(input);
      assert.strictEqual(result, 'expected output');
    });

    it('should handle edge cases', () => {
      assert.strictEqual(myFunction(''), '');
      assert.strictEqual(myFunction(null), null);
    });

    it('should throw for invalid input', () => {
      assert.throws(() => myFunction(undefined), {
        name: 'TypeError',
        message: 'Input cannot be undefined',
      });
    });
  });
});
```

### Running Tests

```bash
# Run all tests
node --run test

# Run tests with coverage
node --run test:coverage

# Run specific test file
node --test packages/core/src/utils/__tests__/parser.test.mjs
```

### End-to-End Tests

The [Playwright][] tests in `e2e/` drive the built site in Chromium: client-side
navigation, the announcement banner, and islands that hydrate on their first
press. They run against the `assert` page of the Node.js API docs, built with
`e2e/doc-kit.config.mjs` into `out/`, so they need the Node.js sources from
[Running the Tool Locally](#running-the-tool-locally):

```bash
# Once, to download the browser
pnpm exec playwright install chromium

# Build the site the tests load
node packages/cli/bin/cli.mjs generate \
  -t html -t html-all \
  -i ../node/doc/api/assert.md \
  -o out \
  --config-file ./e2e/doc-kit.config.mjs

# Serve `out/` and run the tests
node --run test:e2e
```

Playwright serves `out/` itself, on port 3000, and reuses a server that is
already listening there. Build again after changing the generators: the tests
only see what is in `out/`.

## Benchmarks

Generation speed ([walltime](https://codspeed.io/docs/instruments/walltime)) and
memory are measured with [CodSpeed](https://codspeed.io)
(`bench/generate.bench.mjs`), on one thread. Each target in
`bench/doc-kit.config.mjs` builds the [showcase](docs/showcase/index.md), which is also on the website.

Pull requests and commits on `main` measure only the targets their changes can
affect (`bench/affected.mjs`), and CodSpeed reports the others from the baseline.

```bash
node --run bench
node --run bench -- html json
```

## Code Quality

### Linting and Formatting

This project uses automated code quality tools:

```bash
# Format code
node --run format # To only check formatting, use `format:check`

# Lint code
node --run lint # To apply changes, use `lint:fix`
```

### Pre-commit Hooks

This project uses [Husky][] for Git pre-commit hooks that automatically lint and format your code before committing.

You can bypass pre-commit hooks if necessary (not recommended):

```bash
git commit -m "describe your changes" --no-verify
```

## Releasing

Releases are automated with [Changesets][] and require no manual version bumps — maintainers never
edit the `version` field in `package.json` by hand.

When changesets land on `main`, the [`Publish` workflow](.github/workflows/publish.yml) opens (or
updates) a **"Version Packages"** Pull Request that consumes the pending changeset files, bumps the
version in `package.json`, and writes the corresponding `CHANGELOG.md` entries.

To ship a release, a maintainer merges that "Version Packages" PR. The same workflow then:

- publishes the workspace packages to npm (via [npm trusted publishing][] — no token required),
- creates a git tag for each published package, such as `@doc-kit/core@<x.y.z>`, and
- cuts a GitHub Release for each from its changelog.

## Commit Guidelines

This project follows the [Conventional Commits][] specification.

## Developer's Certificate of Origin 1.1

```
By contributing to this project, I certify that:

- (a) The contribution was created in whole or in part by me and I have the right to
  submit it under the open source license indicated in the file; or
- (b) The contribution is based upon previous work that, to the best of my knowledge,
  is covered under an appropriate open source license and I have the right under that
  license to submit that work with modifications, whether created in whole or in part
  by me, under the same open source license (unless I am permitted to submit under a
  different license), as indicated in the file; or
- (c) The contribution was provided directly to me by some other person who certified
  (a), (b) or (c) and I have not modified it.
- (d) I understand and agree that this project and the contribution are public and that
  a record of the contribution (including all personal information I submit with it,
  including my sign-off) is maintained indefinitely and may be redistributed consistent
  with this project or the open source license(s) involved.
```

[Changesets]: https://github.com/changesets/changesets
[Codecov]: https://about.codecov.io/
[Conventional Commits]: https://www.conventionalcommits.org/
[Git]: https://git-scm.com/downloads
[Husky]: https://typicode.github.io/husky/
[npm trusted publishing]: https://docs.npmjs.com/trusted-publishers
[Playwright]: https://playwright.dev/
[pnpm]: https://pnpm.io/
