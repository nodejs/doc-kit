# Command-line API

<!--introduced_in=v1.0.0-->

<!--type=misc-->

The `kittens` command adopts and cares for kittens from a terminal.

## Synopsis

`kittens [options] [name]`

```console
$ kittens --breed=siamese Mittens
Welcome home, Mittens!
```

## Options

<!-- YAML
changes:
  - version: v2.0.0
    pr-url: https://github.com/nodejs/doc-kit/pull/5
    description: Options can also be set in `KITTENS_OPTIONS`.
-->

### `-b`, `--breed=breed`

<!-- YAML
added: v1.0.0
-->

The breed to adopt, one of [`kittens.breeds`][]. **Default:** `tabby`.

### `--age=weeks`

<!-- YAML
added: v1.0.0
-->

The kitten's age, in weeks.

```bash
kittens --age=10 Socks
```

### `--litter=count`

<!-- YAML
added: v1.2.0
-->

> Stability: 1 - Experimental

Adopts `count` kittens from one litter, as [`kittens.litter()`][] does.

### `--feed-all`

<!-- YAML
added: v1.0.0
deprecated: v2.0.0
-->

> Stability: 0 - Deprecated: Feed each kitten instead.

Feeds every kitten before exiting.

### `-h`, `--help`

<!-- YAML
added: v1.0.0
-->

Prints the options and exits.

### `-v`, `--version`

<!-- YAML
added: v1.0.0
-->

Prints the version of `kittens` and exits.

## Environment variables

### `KITTENS_HOME=dir`

<!-- YAML
added: v1.0.0
-->

Where adopted kittens' records are kept. **Default:** `~/.kittens`.

### `KITTENS_OPTIONS=options`

<!-- YAML
added: v2.0.0
-->

Options to apply before the command line's, separated by spaces:

```bash
KITTENS_OPTIONS="--breed=persian --age=9" kittens Fluffy
```

### `NO_COLOR=<any>`

Turns off colors in the output, as described at <https://no-color.org>.

## Exit codes

| Code | Meaning                           |
| ---: | --------------------------------- |
|  `0` | The kitten went home.             |
|  `1` | The adoption failed.              |
|  `9` | An option was invalid or missing. |

[`kittens.breeds`]: kittens.md#kittensbreeds
[`kittens.litter()`]: kittens.md#kittenslittercount-options
