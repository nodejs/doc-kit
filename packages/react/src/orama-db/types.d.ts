import type { MetadataEntry } from '@doc-kit/core/generators/metadata/types';
import type { RawData } from '@orama/orama';

export type OramaDocument = {
  id: string;
  title: string;
  description: string | undefined;
  href: string;
  siteSection: string;
};

export type Generator = GeneratorMetadata<
  {},
  Generate<Array<MetadataEntry>, Promise<RawData | undefined>>,
  ProcessChunk<Array<OramaDocument>, RawData | undefined>
>;
