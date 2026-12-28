import type { MetadataEntry } from '@doc-kit/core/generators/metadata/types';
import type { ShikiOptions } from '@doc-kit/core/plugins/shiki/highlighter.mjs';

import type { PageContent } from './utils/buildContent.mjs';

// What the worker returns for a page, its content compiled.
export type PageCode = Omit<PageContent, 'content'> & { content: string };

export type Generator = GeneratorMetadata<
  {
    ref: string;
    generateNotFoundPage: boolean;
    showReadingTime: boolean;
    shiki: ShikiOptions;
  },
  Generate<
    AsyncIterable<Array<MetadataEntry>>,
    AsyncGenerator<Array<PageCode | { manifest: Array<MetadataEntry> }>>
  >,
  ProcessChunk<{ head: MetadataEntry; entries: Array<MetadataEntry> }, PageCode>
>;
