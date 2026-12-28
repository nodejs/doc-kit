import type { Root } from 'mdast';

export type ParsedDocument = {
  tree: Root;
  // Its path among the documents, without extension (`/fs`)
  path: string;
  mdx: boolean;
};

export type Generator = GeneratorMetadata<
  {},
  Generate<undefined, AsyncGenerator<Array<ParsedDocument>>>,
  // Each item is a file and the directory its path is relative to
  ProcessChunk<[file: string, parent: string], Array<ParsedDocument>>
>;
