import * as v from 'valibot';

import { enforceArray } from './array.mjs';

/**
 * A wrong value given by the user. Its message says all they need to fix it,
 * so the CLI prints it without a stack.
 */
export class InputError extends Error {
  name = 'InputError';
}

/**
 * Creates a validator, called like those of Node.js: with the value, and its
 * name for errors. It returns the value with the defaults of its schema.
 *
 * @template {import('valibot').GenericSchema} T
 * @param {T} schema - The schema
 * @returns {(value: unknown, name: string) => import('valibot').InferOutput<T>}
 */
export const createValidator = schema => (value, name) => {
  const { success, output, issues } = v.safeParse(schema, value);

  if (!success) {
    throw new InputError(`Invalid ${name}:\n${v.summarize(issues)}`);
  }

  return output;
};

// Valibot takes an array for an object without required keys
const notArray = v.custom(
  value => !Array.isArray(value),
  'Invalid type: Expected Object but received Array'
);

/**
 * An object with these options, and any others matching `rest`. Left out, it
 * takes the defaults of its options.
 *
 * @template {import('valibot').ObjectEntries} T
 * @param {T} entries - The schema of each option
 * @param {import('valibot').GenericSchema} [rest] - The schema of the others
 * @returns {import('valibot').OptionalSchema<import('valibot').ObjectSchema<T, undefined>, {}>}
 */
export const object = (entries, rest = v.unknown()) =>
  v.optional(v.pipe(notArray, v.objectWithRest(entries, rest)), {});

/**
 * An object with no other options than these, so it reports misspelled ones.
 *
 * @template {import('valibot').ObjectEntries} T
 * @param {T} entries - The schema of each option
 */
export const strictObject = entries =>
  object(entries, v.never('Unknown option'));

/**
 * An object with any keys, added to the default ones.
 *
 * @template {import('valibot').GenericSchema} T
 * @param {T} item - The schema of each value
 * @param {Record<string, import('valibot').InferOutput<T>>} [defaults]
 * @param {import('valibot').GenericSchema<string>} [key] - The schema of each key
 */
export const record = (item, defaults, key = v.string()) =>
  v.optional(
    v.pipe(
      notArray,
      v.record(key, item),
      v.transform(value => ({ ...defaults, ...value }))
    ),
    {}
  );

/**
 * One of two schemas, whichever a value is meant for. Unlike those of a union,
 * its errors are only about that one.
 *
 * @template {import('valibot').GenericSchema} T
 * @template {import('valibot').GenericSchema} F
 * @param {(value: unknown) => boolean} test - Whether it is meant for the first
 * @param {T} first
 * @param {F} second
 * @returns {import('valibot').LazySchema<T | F>}
 */
export const either = (test, first, second) =>
  v.lazy(value => (test(value) ? first : second));

/**
 * One item, or a list of them.
 *
 * @template {import('valibot').GenericSchema} T
 * @param {T} item - The schema of an item
 */
export const oneOrMany = item => either(Array.isArray, v.array(item), item);

/**
 * One item, or a list of them, always returned as a list.
 *
 * @template {import('valibot').GenericSchema} T
 * @param {T} item - The schema of an item
 * @returns {import('valibot').GenericSchema<import('valibot').InferInput<T> | Array<import('valibot').InferInput<T>>, Array<import('valibot').InferOutput<T>>>}
 */
export const list = item => v.pipe(oneOrMany(item), v.transform(enforceArray));

/**
 * Text, or a value of another schema.
 *
 * @template {import('valibot').GenericSchema} T
 * @param {T} schema - The schema of anything but text
 */
export const stringOr = schema =>
  either(value => typeof value === 'string', v.string(), schema);

/**
 * Text matching a pattern.
 *
 * @param {RegExp} pattern
 * @param {string} expected - What it matches, for errors
 */
export const matching = (pattern, expected) =>
  v.pipe(
    v.string(),
    v.regex(
      pattern,
      ({ received }) => `Expected ${expected} but received ${received}`
    )
  );

/** A schema, as a generator describes its options with. */
export const schema = v.custom(
  value => value?.kind === 'schema',
  'Expected a Valibot schema'
);

// The options below can be left out, for their default if they have one

/**
 * @template {string | undefined} [T=undefined]
 * @param {T} [fallback] - Its default
 * @returns {import('valibot').OptionalSchema<import('valibot').StringSchema<undefined>, T>}
 */
export const string = fallback => v.optional(v.string(), fallback);

/**
 * @template {boolean | undefined} [T=undefined]
 * @param {T} [fallback] - Its default
 * @returns {import('valibot').OptionalSchema<import('valibot').BooleanSchema<undefined>, T>}
 */
export const boolean = fallback => v.optional(v.boolean(), fallback);

/**
 * A whole number, or the text of one, as the command line gives it.
 *
 * @template {number | undefined} [T=undefined]
 * @param {T} [fallback] - Its default
 * @returns {import('valibot').OptionalSchema<import('valibot').GenericSchema<number | string, number>, T>}
 */
export const wholeNumber = fallback =>
  v.optional(
    v.pipe(
      v.custom(
        value =>
          Number.isInteger(value) ||
          (typeof value === 'string' && /^-?\d+$/.test(value)),
        ({ received }) => `Expected a whole number but received ${received}`
      ),
      v.transform(Number)
    ),
    fallback
  );

/**
 * @template {import('valibot').GenericSchema} T
 * @template {Array<import('valibot').InferInput<T>> | undefined} [D=undefined]
 * @param {T} item - The schema of an item
 * @param {D} [fallback] - Its default
 * @returns {import('valibot').OptionalSchema<import('valibot').ArraySchema<T, undefined>, D>}
 */
export const array = (item, fallback) => v.optional(v.array(item), fallback);

// The validators of values that aren't particular to one place

export const validateFunction = createValidator(v.function());

export const validateNonEmptyString = createValidator(
  v.pipe(v.string(), v.nonEmpty())
);

export const validateStringRecord = createValidator(record(v.string()));
