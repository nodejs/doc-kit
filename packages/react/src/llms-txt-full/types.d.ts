import { MetadataEntry } from '@doc-kit/core/generators/metadata/types';

export type Generator = GeneratorMetadata<
  Generate<Array<MetadataEntry>, Promise<string>>,
  ProcessChunk<Array<MetadataEntry>, string>
>;
