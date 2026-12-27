import { unified } from 'unified';
import * as v from 'valibot';

import { createValidator } from '#utils/validation.mjs';

// What the module of a plugin default-exports, as `processor.use()` takes it.
// unified checks it, but skips a missing one.
export const validatePlugin = createValidator(
  v.pipe(
    v.nonNullish(v.any(), 'Expected a default export'),
    // A list is used as a preset, not to be taken for a [plugin, options] pair
    v.transform(plugin =>
      Array.isArray(plugin) ? { plugins: plugin } : plugin
    ),
    v.rawCheck(({ dataset, addIssue }) => {
      try {
        unified().use(dataset.value);
      } catch (error) {
        addIssue({ message: error.message });
      }
    })
  )
);
