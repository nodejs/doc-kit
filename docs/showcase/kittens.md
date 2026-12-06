# Kittens

<!--introduced_in=v1.0.0-->

> Stability: 2 - Stable

<!--type=module-->

<!--source_link=docs/showcase/kittens.js-->

<!--llm_description=Adopt, feed, pet and track kittens.-->

The `kittens` module adopts, feeds and pets kittens.

```bash displayName="npm"
npm install kittens
```

```bash displayName="pnpm"
pnpm add kittens
```

It can be accessed using:

```mjs
import { adopt } from 'kittens';

const kitten = await adopt('Mittens', { breed: 'tabby' });
kitten.pet('chin');
```

```cjs
const { adopt } = require('kittens');

adopt('Mittens', { breed: 'tabby' }).then(kitten => {
  kitten.pet('chin');
});
```

Every kitten is a [`kittens.Kitten`][], an {EventTarget} that dispatches
[`'purr'`][] and [`'nap'`][] events. Names are picked with getrandom(2) when
you don't give one, and the [command-line tool](cli.md) wraps the same API.

> [!TIP]
> Kittens sleep up to 20 hours a day. Adopt in the evening, when they're awake.

## Adoption at a glance

| Breed         | Energy | Lap time | Grooming     |
| ------------- | ------ | -------: | ------------ |
| `'tabby'`     | High   |   20 min | Weekly       |
| `'siamese'`   | Vocal  |   45 min | Weekly       |
| `'persian'`   | Calm   |      2 h | Daily        |
| `'mainecoon'` | Gentle |      1 h | Twice a week |

> [!NOTE]
> Lap time is the median over a hundred naps, measured at room temperature.

## `kittens.adopt(name[, options])`

<!-- YAML
added: v1.0.0
changes:
  - version:
    - v3.1.0
    - v2.9.0
    pr-url: https://github.com/nodejs/doc-kit/pull/1
    description: The `signal` option is supported.
  - version: v2.0.0
    pr-url: https://github.com/nodejs/doc-kit/pull/2
    description: Returns a {Promise} instead of taking a callback.
-->

- `name` {string|null} The kitten's name. When `null`, a name is picked at
  random.
- `options` {Object}
  - `breed` {string} One of [`kittens.breeds`][]. **Default:** `'tabby'`.
  - `age` {number} Age in weeks, at least `8`. **Default:** `12`.
  - `toys` {string[]} Toys that come with the kitten. **Default:** `[]`.
  - `vet` {Object} Where to book checkups.
    - `name` {string} The clinic's name.
    - `phone` {string} A phone number, in E.164 format.
  - `signal` {AbortSignal} Cancels the adoption.
- Returns: {Promise<kittens.Kitten>} Fulfills with the kitten once its
  paperwork is done.

Adopts a kitten. The promise rejects with an `ERR_KITTEN_TOO_YOUNG` error when
`options.age` is under `8`, and with an `AbortError` when `options.signal`
aborts first.

```mjs
import { adopt } from 'kittens';

const controller = new AbortController();
setTimeout(() => controller.abort(), 1000);

try {
  const kitten = await adopt(null, {
    breed: 'siamese',
    toys: ['feather', 'laser'],
    signal: controller.signal,
  });
  console.log(`Welcome home, ${kitten.name}!`);
} catch (error) {
  if (error.name === 'AbortError') {
    console.log('Adoption canceled.');
  }
}
```

```cjs
const { adopt } = require('kittens');

const controller = new AbortController();
setTimeout(() => controller.abort(), 1000);

adopt(null, {
  breed: 'siamese',
  toys: ['feather', 'laser'],
  signal: controller.signal,
})
  .then(kitten => console.log(`Welcome home, ${kitten.name}!`))
  .catch(error => {
    if (error.name === 'AbortError') {
      console.log('Adoption canceled.');
    }
  });
```

> [!IMPORTANT]
> A kitten under eight weeks of age stays with its mother. Pass `age` as a
> number of weeks, not months.

## `kittens.breeds`

<!-- YAML
added: v1.0.0
changes:
  - version: v1.4.0
    pr-url: https://github.com/nodejs/doc-kit/pull/3
    description: Added `'mainecoon'`.
-->

- Type: {string[]}

The breeds [`kittens.adopt()`][] accepts, in alphabetical order.

## `kittens.litter(count[, options])`

<!-- YAML
added: v1.2.0
-->

> Stability: 1 - Experimental. The size of a litter may change between minor
> releases, and so may the order of the kittens in it.

- `count` {number} How many kittens to adopt, from `1` to `6`.
- `options` {Object} The options of [`kittens.adopt()`][], applied to every
  kitten.
- Returns: {Promise<Map<string, kittens.Kitten>>} Fulfills with the kittens,
  keyed by name.

Adopts several kittens from one litter, which keeps siblings together.

## `kittens.watch(kitten, listener)`

<!-- YAML
added: v2.3.0
-->

> Stability: 1.1 - Active development

- `kitten` {kittens.Kitten}
- `listener` {(event: Event) => void} Called with each event the kitten
  dispatches.
- Returns: {Function} Stops watching.

Calls `listener` for every event `kitten` dispatches, whatever its type.

## `kittens.trackSleep(kitten[, interval])`

<!-- YAML
added: v3.0.0
-->

> Stability: 1.0 - Early development

- `kitten` {kittens.Kitten}
- `interval` {number} How often to check on the kitten, in milliseconds.
  **Default:** `60000`.
- Returns: {AsyncIterable<number>} Yields the minutes of each nap.

## `kittens.microchip(kitten)`

<!-- YAML
added: v3.2.0
-->

> Stability: 1.2 - Release candidate

- `kitten` {kittens.Kitten}
- Returns: {string} The chip's 15-digit identifier.

## `kittens.feedAll(food)`

<!-- YAML
added: v1.0.0
deprecated: v2.0.0
-->

> Stability: 0 - Deprecated: Use [`kitten.feed()`][] on each kitten instead.

- `food` {string}

Feeds every kitten adopted by this process.

> [!WARNING]
> Kittens eat at their own pace. Feeding them all at once leaves the slowest
> one hungry.

## `kittens.callback(name, callback)`

<!-- YAML
added: v1.0.0
-->

> Stability: 3 - Legacy: Use [`kittens.adopt()`][] instead, which returns a
> {Promise}.

- `name` {string}
- `callback` {Function}
  - `err` {Error|null}
  - `kitten` {kittens.Kitten}

The callback form of [`kittens.adopt()`][], from before it returned a promise.

## `kittens.declaw(kitten)`

<!-- YAML
added: v1.0.0
deprecated: v1.1.0
removed: v2.0.0
-->

> Stability: 0 - Deprecated

> [!CAUTION]
> Declawing harms kittens. This method has no replacement.

## Class: `kittens.Kitten`

<!-- YAML
added: v1.0.0
-->

- Extends: {EventTarget}

A kitten. Create one with [`kittens.adopt()`][] or `new kittens.Kitten()`.

### `new kittens.Kitten(name[, options])`

<!-- YAML
added: v1.0.0
-->

- `name` {string}
- `options` {Object} The options of [`kittens.adopt()`][].

### Static method: `kittens.Kitten.from(record)`

<!-- YAML
added: v2.1.0
-->

- `record` {Object} A record from a shelter's database.
  - `name` {string}
  - `born` {Date}
  - `breed` {string}
- Returns: {kittens.Kitten}

Creates a kitten from a shelter record. A `record.born` less than eight weeks
ago throws a {RangeError}.

```js
const { Kitten } = require('kittens');

const kitten = Kitten.from({
  name: 'Socks',
  born: new Date('2025-01-15'),
  breed: 'persian',
});
```

### Event: `'purr'`

<!-- YAML
added: v1.0.0
-->

- `event` {Event}

Dispatched while the kitten is content, at most once a second.

### Event: `'nap'`

<!-- YAML
added: v1.3.0
-->

- `event` {CustomEvent}
  - `detail` {Object}
    - `minutes` {number} How long the nap lasted.

Dispatched when the kitten wakes from a nap.

```mjs
import { adopt } from 'kittens';

const kitten = await adopt('Whiskers');
kitten.addEventListener('nap', ({ detail }) => {
  console.log(`Slept for ${detail.minutes} minutes`);
});
```

### `kitten.name`

<!-- YAML
added: v1.0.0
-->

- Type: {string}

The kitten's name. Renaming a kitten doesn't change its microchip.

### `kitten.age`

<!-- YAML
added: v1.0.0
-->

- Type: {number}

The kitten's age, in weeks.

### `kitten.feed(food[, amount[, unit]][, callback])`

<!-- YAML
added: v1.0.0
changes:
  - version: v1.5.0
    pr-url: https://github.com/nodejs/doc-kit/pull/4
    description: The `unit` parameter is supported.
-->

- `food` {string|Buffer} What to serve.
- `amount` {number} **Default:** `1`.
- `unit` {string} `'g'` or `'oz'`. **Default:** `'g'`.
- `callback` {Function} Called once the bowl is empty.
- Returns: {boolean} `false` when the kitten isn't hungry.

Fills the kitten's bowl.

```diff
- kitten.feed('tuna', 50);
+ kitten.feed('tuna', 50, 'g');
```

### `kitten.pet([...spots])`

<!-- YAML
added: v1.0.0
-->

- `...spots` {string} Where to pet the kitten, such as `'chin'` or `'ears'`.
  **Default:** `'head'`.
- Returns: {undefined}

Pets the kitten. A content kitten dispatches a [`'purr'`][] event.

### `kitten.toJSON()`

<!-- YAML
added: v2.1.0
llm_description: Serializes a kitten to the shelter record format.
-->

- Returns: {Object} A record that [`kittens.Kitten.from()`][] reads back.

```json displayName="Mittens.json"
{
  "name": "Mittens",
  "born": "2025-03-02T00:00:00.000Z",
  "breed": "tabby"
}
```

### `kitten[Symbol.asyncIterator]()`

<!-- YAML
added: v2.3.0
-->

- Returns: {AsyncIterator<Event>}

Iterates over the events the kitten dispatches.

```mjs
import { adopt } from 'kittens';

for await (const event of await adopt('Shadow')) {
  console.log(event.type);
}
```

### `kitten.whiskers`

<!-- YAML
type: misc
-->

A kitten has about 24 whiskers, and it doesn't like them touched. They aren't
exposed as a property.

## Promises API

<!--module=kittens/promises-->

The same functions are also exported from `kittens/promises`.

```mjs
import { adopt } from 'kittens/promises';
```

```cjs
const { adopt } = require('kittens/promises');
```

### `kittensPromises.adopt(name[, options])`

<!-- YAML
added: v2.0.0
-->

- `name` {string|null}
- `options` {Object} The options of [`kittens.adopt()`][].
- Returns: {Promise<kittens.Kitten>}

The same function as [`kittens.adopt()`][].

## TypeScript

The package ships its own types:

```ts displayName="adopt.ts"
import { adopt, type Kitten } from 'kittens';

const kitten: Kitten = await adopt('Luna', { breed: 'mainecoon' });
```

[`'nap'`]: #event-nap
[`'purr'`]: #event-purr
[`kitten.feed()`]: #kittenfeedfood-amount-unit-callback
[`kittens.Kitten`]: #class-kittenskitten
[`kittens.Kitten.from()`]: #static-method-kittenskittenfromrecord
[`kittens.adopt()`]: #kittensadoptname-options
[`kittens.breeds`]: #kittensbreeds
