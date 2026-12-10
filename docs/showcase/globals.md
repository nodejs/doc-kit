# Global objects

<!--introduced_in=v1.0.0-->

<!--type=global-->

Once the `kittens` module is loaded, these are available everywhere, with no
`import` or `require()`.

## Class: `Kitten`

<!-- YAML
added: v1.0.0
-->

The [`kittens.Kitten`][] class.

## `adoptKitten(name[, options])`

<!-- YAML
added: v1.0.0
-->

- `name` {string|null}
- `options` {Object}
- Returns: {Promise<kittens.Kitten>}

The same function as [`kittens.adopt()`][].

## `catnip`

<!-- YAML
added: v1.1.0
-->

> Stability: 1 - Experimental

- Type: {Symbol}

A well-known symbol. A kitten treats an object with a `[catnip]` method as a
toy.

```js
const ball = {
  [catnip]() {
    return 'bounce';
  },
};
```

[`kittens.Kitten`]: kittens.md#class-kittenskitten
[`kittens.adopt()`]: kittens.md#kittensadoptname-options
