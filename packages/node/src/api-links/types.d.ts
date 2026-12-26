export interface ProgramExports {
  ctors: Array<string>;
  identifiers: Array<string>;
  indirects: Record<string, string>;
}

export type Generator = GeneratorMetadata<
  {
    sourceURL: string;
  },
  Generate<
    Array<import('acorn').Program & { path: string }>,
    Promise<Record<string, string>>
  >
>;
