import { readFile } from 'node:fs/promises';
import { relative, sep } from 'node:path/posix';

import { parse as parseYaml } from 'yaml';

import { validateFiles } from '#generators/validation.mjs';
import { DISABLED_SECTION } from '#incremental/constants.mjs';
import getConfig from '#utils/configuration/index.mjs';
import { withExt } from '#utils/file.mjs';
import { findFiles, globParent } from '#utils/glob.mjs';
import { getProcessor } from '#utils/markdown/processor.mjs';
import { QUERIES } from '#utils/queries/constants.mjs';
import { linkStabilityPrefixes } from '#utils/stability.mjs';

import { STABILITY_INDEX_URL } from './constants.mjs';

/**
 * Determines whether a file should be parsed as MDX. A `.mdx` extension opts in
 * by default, but an explicit `mdx` boolean in the file's `---` frontmatter
 * always takes precedence (so a `.md` file can opt in, or a `.mdx` file out).
 *
 * @param {string} path - Absolute file path
 * @param {string} content - Raw file contents
 * @returns {boolean}
 */
const isMdxFile = (path, content) => {
  const frontmatter = QUERIES.standardYamlFrontmatter.exec(content);

  if (frontmatter) {
    try {
      const { mdx } = parseYaml(frontmatter[1]) ?? {};

      if (typeof mdx === 'boolean') {
        return mdx;
      }
    } catch {
      // Node.js core docs use a non-standard frontmatter dialect that may fail
      // to parse here; fall back to the extension check below.
    }
  }

  return path.endsWith('.mdx');
};

/**
 * Process a chunk of markdown files in a worker thread.
 * Loads and parses markdown files into AST representations.
 *
 * @type {import('./types').Generator['processChunk']}
 */
export async function processChunk(filePaths) {
  const results = [];

  for (const [path, parent] of filePaths) {
    const content = await readFile(path, 'utf8');

    const mdx = isMdxFile(path, content);

    // The path is the relative path minus the extension
    const relativePath = sep + withExt(relative(parent, path));

    const processor = getProcessor('ast', { mdx });

    let tree;

    if (mdx) {
      // A `<!-- -->` HTML comment is invalid MDX, so the frontmatter can't be
      // rewritten in-source. Blank it, so that errors keep their line, parse as
      // MDX, then re-attach it as the YAML `html` node the metadata stage expects.
      const frontmatter = QUERIES.standardYamlFrontmatter.exec(content);
      const source = content.replace(QUERIES.standardYamlFrontmatter, block =>
        block.replace(/[^\n]/g, '')
      );

      tree = processor.parse(source);

      if (frontmatter) {
        tree.children.unshift({
          type: 'html',
          value: `<!-- YAML\n${frontmatter[1]}\n-->`,
        });
      }
    } else {
      const value = content.replace(
        QUERIES.standardYamlFrontmatter,
        (_, yaml) => `<!-- YAML\n${yaml}\n-->`
      );

      tree = processor.parse(value);
    }

    linkStabilityPrefixes(tree, STABILITY_INDEX_URL);

    tree = await processor.run(tree, { path });

    results.push({ tree, path: relativePath, mdx });
  }

  return results;
}

/**
 * Generates AST trees from markdown input files.
 *
 * @type {import('./types').Generator['generate']}
 */
export async function* generate(
  _,
  worker,
  { incremental = DISABLED_SECTION } = {}
) {
  const { ast: config } = getConfig();

  const files = new Map();

  for (const input of config.input) {
    const parent = globParent(input);

    for (const child of findFiles(input, { ignore: config.ignore }).sort()) {
      // Only the first pattern matching a file reads it
      if (!files.has(child)) {
        files.set(child, [child, parent]);
      }
    }
  }

  validateFiles(
    [...files.keys()],
    `Markdown input "${config.input.join(', ')}"`
  );

  yield* incremental.reuse([...files.values()], stale => worker.stream(stale), {
    /** @param {[string, string]} file */
    key: async file => [...file, await readFile(file[0])],
    lazy: 'tree',
  });
}
