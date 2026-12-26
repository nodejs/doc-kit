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
    Array<import('@doc-kit/core/generators/ast-js/types').JsProgram>,
    Promise<Record<string, string>>
  >
>;
