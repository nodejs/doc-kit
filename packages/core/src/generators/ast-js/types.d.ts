import type { Program } from 'acorn';

// A parsed JavaScript file, with the path it was read from
export type JsProgram = Program & { path: string };

export type Generator = GeneratorMetadata<
  {},
  Generate<undefined, AsyncGenerator<Array<JsProgram>>>,
  // Each item is the path of a file
  ProcessChunk<string, Array<JsProgram>>
>;
