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
  The toolkit behind the <a href="https://nodejs.org/api">Node.js API docs</a>: Markdown in, a website with search, JSON, <code>llms.txt</code> and man pages out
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

## What is this repo?

[doc-kit](https://doc-kit.nodejs.org) is the tooling that builds the [Node.js API reference](https://nodejs.org/api). It reads the API described in your Markdown and MDX (its methods, typed parameters, history and stability) and turns it into documentation: a static website with search, JSON described by a schema, `llms.txt` for language models, man pages, and any other format a generator can write.

doc-kit is a standalone project within the [Node.js organization](https://github.com/nodejs), maintained by the Node.js Web Infrastructure team. It isn't tied to Node.js: any project with an API to document can use it.

```bash
npm install --save-dev @doc-kit/cli @doc-kit/generator-react
npx @doc-kit/cli generate -t html -t orama-db -i "docs/**/*.md" -o out
npx @doc-kit/cli preview

# Serving ./out at http://localhost:3000/
```

[Getting started](https://doc-kit.nodejs.org/getting-started) takes you from one Markdown file to a site with search in a few minutes, and the [documentation](https://doc-kit.nodejs.org) covers the CLI, configuration, generators and theming.

## Packages

This repository is a monorepo. Each package is published to npm on its own:

| Package                                      | What it is                                                                             |
| -------------------------------------------- | -------------------------------------------------------------------------------------- |
| [`@doc-kit/cli`](packages/cli)               | The `doc-kit` command, which runs generators from the terminal                         |
| [`@doc-kit/core`](packages/core)             | The engine: the pipeline, the Markdown parser and the shared APIs generators build on  |
| [`@doc-kit/generator-react`](packages/react) | The website (`html`), its search index (`orama-db`), `llms.txt` and the sitemap        |
| [`@doc-kit/typedoc`](packages/typedoc)       | A TypeDoc plugin that writes doc-kit Markdown from TypeScript and JSDoc (experimental) |
| [`@node-core/doc-kit`](packages/node)        | The Node.js preset: the generators and configuration only the Node.js API docs need    |

## Used by

- [Node.js API reference](https://nodejs.org/api)
- [Node.js Learn](https://nodejs.org/learn)
- [Undici](https://undici.nodejs.org/)
- [webpack](https://webpack-doc-kit.vercel.app/)

Using doc-kit somewhere else? Open a pull request adding it to the [introduction](docs/introduction.md#used-by).

## Contributing

This project adopts the Node.js [Code of Conduct][].

Bug reports, ideas and pull requests are welcome in the [issue tracker][]. Please read the [Contribution Guidelines][] before opening a pull request: they cover setting up the repository, tests, benchmarks and changesets.

You can find the team in the `#nodejs-doc-kit` channel on the [OpenJS Slack][].

### Deployment

The [documentation site](https://doc-kit.nodejs.org) is built with doc-kit itself, from [`www/`](www) and [`docs/`](docs), and deployed to [Cloudflare Workers](https://workers.cloudflare.com/) from `main`. Packages are released to npm with [Changesets](https://github.com/changesets/changesets).

## Relevant Links

[Documentation](https://doc-kit.nodejs.org)

[Markdown Specification](https://doc-kit.nodejs.org/specification)

[Code of Conduct][]

[Contribution Guidelines][]

[Issue Tracker][]

## Thanks

- Thanks to all contributors and collaborators that make this project possible.
- Thanks to [Cloudflare](https://cloudflare.com) for providing the infrastructure that serves the doc-kit documentation site.
- Thanks to [CodSpeed](https://codspeed.io/) for providing the benchmarking platform that catches performance regressions in pull requests.
- Thanks to [Codecov](https://codecov.io/) for providing code coverage reports.

[code of conduct]: https://github.com/nodejs/admin/blob/main/CODE_OF_CONDUCT.md
[contribution guidelines]: https://github.com/nodejs/doc-kit/blob/main/CONTRIBUTING.md
[issue tracker]: https://github.com/nodejs/doc-kit/issues
[openjs slack]: https://slack.openjsf.org/
