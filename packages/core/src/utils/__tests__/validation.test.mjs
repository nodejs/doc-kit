import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as v from 'valibot';

import {
  createValidator,
  InputError,
  object,
  oneOrMany,
  record,
  strictObject,
  wholeNumber,
} from '../validation.mjs';

/**
 * Validates a value once.
 *
 * @param {import('valibot').GenericSchema} schema
 * @param {unknown} value
 * @param {string} name
 */
const validate = (schema, value, name) => createValidator(schema)(value, name);

describe('createValidator', () => {
  it('returns the value with its defaults', () => {
    const schema = object({ name: v.optional(v.string(), 'default') });

    assert.deepEqual(validate(schema, { other: 1 }, 'options'), {
      name: 'default',
      other: 1,
    });
  });

  it('throws an InputError naming the value and each wrong value', () => {
    const schema = object({ a: v.string(), b: v.number() });

    assert.throws(
      () => validate(schema, { a: 1, b: 'x' }, 'options'),
      error => {
        assert.ok(error instanceof InputError);
        assert.match(error.message, /^Invalid options:\n[^]*at a\n[^]*at b$/);

        return true;
      }
    );
  });
});

describe('object', () => {
  it('rejects arrays', () => {
    assert.throws(() => validate(object({}), [], 'options'), InputError);
  });
});

describe('oneOrMany', () => {
  it('names the wrong item of an array', () => {
    const schema = object({ input: oneOrMany(v.string()) });

    assert.doesNotThrow(() => validate(schema, { input: 'a' }, 'options'));
    assert.throws(() => validate(schema, { input: ['a', 1] }, 'options'), {
      message: /at input\.1$/,
    });
  });
});

describe('strictObject', () => {
  it('names an unknown option', () => {
    assert.throws(() => validate(strictObject({}), { typo: 1 }, 'options'), {
      message: /Unknown option\n.*at typo$/,
    });
  });
});

describe('record', () => {
  it('adds the values to the default ones', () => {
    const schema = record(v.string(), { a: '1', b: '2' });

    assert.deepEqual(validate(schema, { b: '3' }, 'options'), {
      a: '1',
      b: '3',
    });
    assert.throws(() => validate(schema, [], 'options'), InputError);
  });
});

describe('wholeNumber', () => {
  it('takes numbers, and their text', () => {
    assert.equal(validate(wholeNumber(), 2, 'number'), 2);
    assert.equal(validate(wholeNumber(), '2', 'number'), 2);
    assert.equal(validate(wholeNumber(3), undefined, 'number'), 3);
  });

  it('rejects anything else', () => {
    for (const value of [1.5, NaN, Infinity, '', ' ', 'x', null, [2], true]) {
      assert.throws(() => validate(wholeNumber(), value, 'number'), InputError);
    }
  });
});
