import * as v from 'valibot';

import { createValidator } from '#utils/validation.mjs';

// unified checks the plugins it's given, but skips a missing one
export const validatePlugin = createValidator(
  v.nonNullish(v.any(), 'Expected a default export')
);
