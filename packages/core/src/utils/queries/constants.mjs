export const VALID_JAVASCRIPT_PROPERTY = /^[.a-z0-9$_'-]+$/i;

// This defines the actual REGEX Queries
export const QUERIES = {
  // Fixes the references to Markdown pages into the API documentation
  markdownUrl: /^(?![+a-zA-Z]+:)([^#?]+)\.mdx?(#.+)?$/,
  // ReGeX for handling Stability Indexes Metadata
  stabilityIndex: /^Stability: ([0-5](?:\.[0-3])?)(?:\s*-\s*)?(.*)$/s,
  // ReGeX for handling the Stability Index Prefix
  stabilityIndexPrefix: /^Stability: ([0-5](?:\.[0-3])?)/,
  // ReGeX for retrieving the inner content from a YAML block
  yamlInnerContent: /^<!--[ ]?(?:YAML([\s\S]*?)|([ \S]*?))?[ ]?-->/,
  // ReGeX for standard Markdown YAML frontmatter
  standardYamlFrontmatter: /^---\r?\n([\s\S]*?)\r?\n---/,
  // ReGeX for finding references to Unix manuals
  unixManualPage: /\b([a-z.]+)\((\d)([a-z]?)\)/g,
  // Runs of whitespace, to collapse into one space
  whitespace: /\s+/g,
  // ReGeX for determining a typed list's non-property names
  typedListStarters: /^(Returns|Extends|Type)(?::\s*|\s+|$)/,
};
