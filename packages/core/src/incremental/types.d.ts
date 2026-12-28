// Files, relative to the output directory (POSIX, no leading slash), with
// their size and modification time when the build finished
export type Files = Record<string, string>;

// Files by the hash of the item they were written for, or by the label they
// were recorded under
export type Outputs = Record<string, Files>;

// The manifest at `<output>/.doc-kit/manifest.json`, by generator
export type Manifest = Record<string, Outputs>;

export type PartitionOptions<T> = {
  // What to hash for an item: one value or an array. Defaults to the item
  key?: (item: T) => unknown;
  // The file or files an item is written to, relative to the output directory
  files: (item: T) => string | Array<string>;
};

export type ReuseOptions<T, R> = {
  // As for `partition`, or a promise of it
  key?: (item: T) => unknown | Promise<unknown>;
  // A field of each result to only load once it is read
  lazy?: string;
  // The file `make` writes an item's result to, relative to the output
  // directory. The result is then read back with `read` instead of being
  // stored a second time
  file?: (item: T) => string;
  read?: (path: string) => Promise<R>;
};

// A generator's section of the incremental state
export type IncrementalSection = {
  // Yields one result per item, in order. `make` receives the items without a
  // stored result, and must yield one result for each, in order
  reuse<T, R>(
    items: Array<T> | AsyncIterable<Array<T>>,
    make: (
      stale: Array<T> | AsyncIterable<Array<T>>
    ) => AsyncIterable<Array<R>>,
    options?: ReuseOptions<T, R>
  ): AsyncIterable<Array<R>>;
  // Returns the items whose files have to be written again
  partition<T>(items: Array<T>, options: PartitionOptions<T>): Array<T>;
  // Tracks files that don't belong to an item, such as assets
  record(label: string, ...files: Array<string>): void;
  // Hashes values computed at run time into every key. Must be called before
  // the first `reuse` or `partition`
  salt(compute: () => Array<unknown> | Promise<Array<unknown>>): Promise<void>;
  // Hashes values into a string
  digest(...parts: Array<unknown>): string;
};

// The incremental state for a run: one manifest per output directory
export type IncrementalStore = {
  section(
    generator: GeneratorMetadata<any, any>,
    config: Record<string, unknown> | undefined
  ): Promise<IncrementalSection>;
  // Removes what this run did not use, and saves the manifests
  save(): Promise<void>;
};
