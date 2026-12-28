// Stands in for the types of `mdast-util-mdx` and `mdast-util-directive`, which
// declare nodes that satteri's types declare too, differently
import type { Options } from 'mdast-util-to-markdown';

export function mdxToMarkdown(): Options;
export function directiveToMarkdown(): Options;
