'use strict';

const BREEDS = ['mainecoon', 'persian', 'siamese', 'tabby'];

class Kitten extends EventTarget {
  constructor(name, options = {}) {
    super();
    this.name = name;
    this.age = options.age ?? 12;
    this.breed = options.breed ?? 'tabby';
  }

  static from(record) {
    return new Kitten(record.name, { breed: record.breed });
  }

  feed(food, amount = 1, unit = 'g', callback) {
    callback?.(food, amount, unit);
    return true;
  }

  pet(...spots) {
    if (spots.length > 0) {
      this.dispatchEvent(new Event('purr'));
    }
  }

  toJSON() {
    return { name: this.name, breed: this.breed };
  }
}

function adopt(name, options = {}) {
  if ((options.age ?? 12) < 8) {
    const error = new RangeError('A kitten must be at least 8 weeks old');
    error.code = 'ERR_KITTEN_TOO_YOUNG';
    return Promise.reject(error);
  }

  return Promise.resolve(new Kitten(name ?? 'Mittens', options));
}

function litter(count, options) {
  return Promise.all(
    Array.from({ length: count }, (_, i) => adopt(`Kitten ${i + 1}`, options))
  ).then(kittens => new Map(kittens.map(kitten => [kitten.name, kitten])));
}

module.exports = {
  adopt,
  breeds: BREEDS,
  Kitten,
  litter,
};
