import * as v from 'valibot';

import { createValidator, object, oneOrMany } from '#utils/validation.mjs';

const textOrNumber = v.union([v.string(), v.number()]);

// YAML reads text such as `1.0` or `404` as a number
const text = v.pipe(textOrNumber, v.transform(String));

const versions = v.nullish(oneOrMany(text));

const change = object({
  // The versions the change was introduced in simultaneously
  version: oneOrMany(text),
  'pr-url': versions,
  // The commit of a change older than pull requests
  commit: versions,
  description: v.nullish(text, ''),
});

// The metadata of a section: the properties of its YAML comments, or of the
// page's frontmatter, along with any others
export const validateMetadata = createValidator(
  object({
    // What doc-kit sets itself, which a page can override
    api: v.optional(text),
    path: v.optional(text),
    basename: v.optional(text),

    // The kind of the API, or of the page
    type: v.nullish(text),
    // The heading's anchor, in place of the slug of its text
    anchor: v.nullish(text),
    // The path of the source code implementing it
    source_link: v.nullish(text),
    // Its description in `llms.txt`
    llm_description: v.nullish(text),
    tags: v.nullish(oneOrMany(text)),

    added: versions,
    // TODO(@avivkeller): Merge this with `added`
    introduced_in: versions,
    deprecated: versions,
    removed: versions,
    // The Node-API versions it is available in
    napiVersion: v.nullish(oneOrMany(textOrNumber)),

    changes: v.nullish(v.array(change)),
  })
);
