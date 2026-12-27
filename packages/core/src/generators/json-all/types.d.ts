import type { Document } from '../json/generated/schema';

/**
 * Every document of a documentation set
 */
export interface Bundle {
  /** The URL of the schema the bundle conforms to */
  $schema: string;
  documents: Array<Document>;
}

export type Generator = GeneratorMetadata<
  Generate<Array<Document>, Promise<Bundle>>
>;
