<p align="center">
  <br />
  <a href="https://doc-kit.nodejs.org">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="www/public/logos/doc-kit-light.svg">
      <img src="www/public/logos/doc-kit-dark.svg" width="280px" alt="doc-kit">
    </picture>
  </a>
</p>

<p align="center">
  The toolkit behind the <a href="https://nodejs.org/api">Node.js API docs</a>
</p>

<p align="center">
  <a title="MIT License" href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License" />
  </a>
  <a title="npm" href="https://www.npmjs.com/package/@doc-kit/cli">
    <img src="https://img.shields.io/npm/v/@doc-kit/cli" alt="@doc-kit/cli on npm" />
  </a>
  <a title="Codecov" href="https://codecov.io/gh/nodejs/doc-kit">
    <img src="https://codecov.io/gh/nodejs/doc-kit/graph/badge.svg?token=TZRUKKDICU" alt="Codecov coverage badge" />
  </a>
  <br />
  <img src="https://github.com/nodejs/doc-kit/actions/workflows/ci.yml/badge.svg" alt="CI" />
  <a title="scorecard" href="https://securityscorecards.dev/viewer/?uri=github.com/nodejs/doc-kit">
    <img src="https://api.securityscorecards.dev/projects/github.com/nodejs/doc-kit/badge" alt="doc-kit scorecard badge" />
  </a>
  <a title="OpenSSF Best Practices" href="https://www.bestpractices.dev/projects/29">
    <img src="https://www.bestpractices.dev/projects/29/badge" alt="OpenSSF Best Practices badge" />
  </a>
  <br />
  <br />
</p>

## What is doc-kit?

doc-kit is the documentation toolkit for APIs. It parses your docs and source code into one syntax tree that understands your API, and generates everything you need from it.

<p align="center">
  <img src="www/public/home/hero.svg" width="552" alt="Markdown, MDX, TypeScript and JavaScript flow into doc-kit, which parses them into typed API entries and writes HTML, JSON, a search index, llms.txt and man pages from them">
</p>

It powers the [Node.js API docs](https://nodejs.org/api), which serve about 5 billion requests a month. doc-kit is a standalone project within the Node.js organization, maintained by the Node.js Web Infrastructure team, and works for any project with an API.

- **One tree, every output.** A website, JSON, a search index, `llms.txt` and man pages, all from a single parse. Write a generator for anything else.
- **Built on the modern web.** Rendered with [Preact](https://preactjs.com), bundled with [Vite](https://vite.dev) and [Rolldown](https://rolldown.rs), highlighted with [Shiki](https://shiki.style) and searched with [Orama](https://docs.orama.com). Pages hydrate as islands and swap in place through the Navigation API.
- **Light by default.** Static HTML with about 10 KB of JavaScript up front.

## Performance

<p align="center">
  <img src="docs/diagrams/benchmark.svg" width="720" alt="Bar chart of build times for the Node.js API docs: llms.txt 1.9 s, search index 2.2 s, JSON 2.3 s, the website with 794 pages 8.6 s, and all of them at once 9.1 s">
</p>

Every output reads the same tree, so building all of them takes barely longer than the website alone. These are the Node.js v26.12.1 API docs, the median of five clean builds on an AMD Ryzen 9 8945HX with 4 threads. [Run the benchmark yourself](https://doc-kit.nodejs.org/introduction#performance).

## Getting started

```bash
npm install --save-dev @doc-kit/cli @doc-kit/generator-react
npx @doc-kit/cli generate -t html -t orama-db -i "docs/**/*.md" -o out
npx @doc-kit/cli preview
```

Follow the [Getting started guide](https://doc-kit.nodejs.org/getting-started), or read the [documentation](https://doc-kit.nodejs.org).

## Packages

This repository is a monorepo with these packages, each published to npm:

| Package                                      | What it is                                                               |
| -------------------------------------------- | ------------------------------------------------------------------------ |
| [`@doc-kit/cli`](packages/cli)               | The `doc-kit` command-line tool                                          |
| [`@doc-kit/core`](packages/core)             | The generator pipeline, Markdown parser and shared APIs                  |
| [`@doc-kit/generator-react`](packages/react) | Generators for the website, search index, `llms.txt` and sitemap         |
| [`@doc-kit/typedoc`](packages/typedoc)       | Experimental TypeDoc plugin that writes doc-kit Markdown from TypeScript |
| [`@node-core/doc-kit`](packages/node)        | Generators and configuration specific to the Node.js API docs            |

## Contributing

This project adopts the Node.js [Code of Conduct][].

Report bugs and suggest features in the [issue tracker][]. Read the [Contribution Guidelines][] before opening a pull request.

The team is in the `#nodejs-doc-kit` channel on the [OpenJS Slack][].

### Deployment

The [documentation site](https://doc-kit.nodejs.org) is built with doc-kit from [`www/`](www) and [`docs/`](docs) and deployed to [Cloudflare Workers](https://workers.cloudflare.com/) from `main`. Packages are released to npm with [Changesets](https://github.com/changesets/changesets).

## Relevant Links

[Documentation](https://doc-kit.nodejs.org)

[Markdown Specification](https://doc-kit.nodejs.org/specification)

[Code of Conduct][]

[Contribution Guidelines][]

[Issue Tracker][]

## Thanks

- Thanks to all contributors and collaborators.
- Thanks to [Cloudflare](https://cloudflare.com) for hosting the documentation site.
- Thanks to [CodSpeed](https://codspeed.io/) for benchmarking pull requests.
- Thanks to [Codecov](https://codecov.io/) for coverage reports.

[code of conduct]: https://github.com/nodejs/admin/blob/main/CODE_OF_CONDUCT.md
[contribution guidelines]: https://github.com/nodejs/doc-kit/blob/main/CONTRIBUTING.md
[issue tracker]: https://github.com/nodejs/doc-kit/issues
[openjs slack]: https://slack.openjsf.org/
