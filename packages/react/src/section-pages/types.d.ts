import type { MetadataEntry } from '@doc-kit/core/generators/metadata/types';
import type { InferOutput } from 'valibot';

export type Configuration = InferOutput<
  typeof import('./index.mjs').default.configuration
>;

/**
 * A group of consecutive metadata entries that become one chunk page, headed
 * by the entry whose heading starts the section.
 */
export type Chunk = {
  head: MetadataEntry;
  // The original depth of the chunk's heading
  depth: number;
  entries: Array<MetadataEntry>;
  // The chunk's unique file name within its module, once assigned
  name?: string;
  // The chunk page's path (`/fs/readFile`), once assigned
  path?: string;
};

export type Generator = GeneratorMetadata<
  Generate<
    AsyncIterable<Array<MetadataEntry>>,
    AsyncGenerator<Array<MetadataEntry>>
  >
>;
