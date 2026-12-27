import * as v from 'valibot';

import { markdownSchema } from '#utils/configuration/validation.mjs';
import {
  createValidator,
  either,
  object,
  oneOrMany,
  schema,
} from '#utils/validation.mjs';

export const validateGenerator = createValidator(
  object({
    name: v.pipe(v.string(), v.nonEmpty()),
    generate: v.function(),
    processChunk: v.optional(v.function()),
    dependsOn: v.nullish(v.string()),
    dependent: v.nullish(oneOrMany(v.string())),
    markdown: v.optional(markdownSchema),
    configuration: v.optional(
      either(value => typeof value === 'function', v.function(), schema)
    ),
  })
);

// The files matching the `input` of a generator
export const validateFiles = createValidator(
  v.pipe(v.array(v.string()), v.nonEmpty('Found no files'))
);

/**
 * Finds the chain of inputs leading from a generator back to one already in it.
 *
 * @param {string} specifier - The generator
 * @param {Map<string, string | undefined>} inputOf - The input of each generator
 * @returns {Array<string> | undefined}
 */
const findCycle = (specifier, inputOf) => {
  const chain = [specifier];

  for (let input = inputOf.get(specifier); input; input = inputOf.get(input)) {
    if (chain.includes(input)) {
      return [...chain, input];
    }

    chain.push(input);
  }
};

// The input of each generator, none of which can read from itself
export const validateInputs = createValidator(
  v.pipe(
    v.map(v.string(), v.optional(v.string())),
    v.rawCheck(({ dataset, addIssue }) => {
      if (!dataset.typed) {
        return;
      }

      for (const specifier of dataset.value.keys()) {
        const cycle = findCycle(specifier, dataset.value);

        if (cycle) {
          addIssue({
            message: `Generators depend on each other: ${cycle.join(' → ')}`,
          });

          // The others in the cycle would report it again
          return;
        }
      }
    })
  )
);
