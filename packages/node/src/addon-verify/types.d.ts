import type { MetadataEntry } from '@doc-kit/core/generators/metadata/types';

export interface AddonFile {
  name: string;
  content: string;
}

export type Generator = GeneratorMetadata<
  {},
  Generate<Array<MetadataEntry>, Promise<Array<Array<AddonFile>>>>
>;
