import type { MetadataEntry } from '@doc-kit/core/generators/metadata/types';
import type { Orama, RawData } from '@orama/orama';

/**
 * Schema for the Orama database entry
 */
export interface OramaDbEntry {
  name: string;
  type: string;
  desc: string;
  stability: number;
  stabilityText: string;
  meta: {
    changes: string[];
    added: string[];
    napiVersion: string[];
    deprecated: string[];
    removed: string[];
  };
}

/**
 * Represents the Orama database for API docs
 */
export type OramaDb = Orama<OramaDbEntry>;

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
