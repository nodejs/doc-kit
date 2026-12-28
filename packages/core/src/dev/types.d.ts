export type DevOptions = {
  // A directory for temporary files, removed when the process exits
  directory: string;
};

// A site that `doc-kit dev` serves
export type DevSite = {
  // The directory with the files to serve besides the pages
  output: string;
  // Takes the generator's input, on every build
  update: (input: any) => Promise<void>;
  // Called when a file other than a source changed, before the next build
  invalidate: () => void;
  // Renders the page at a path, without its leading slash
  render: (
    path: string
  ) => Promise<{ status: number; html: string } | undefined>;
};

export type CreateDevSite = (options: DevOptions) => Promise<DevSite>;

export type DevServer = {
  // Reloads the open pages. With an error, every page shows it instead, until
  // the next call
  refresh: (error?: Error) => void;
  // Starts accepting requests, and returns the URL
  listen: (options: ListenOptions) => Promise<string>;
};

export type ListenOptions = {
  host: string;
  port: number;
  // Stops the server, and watching the files
  signal?: AbortSignal;
};
