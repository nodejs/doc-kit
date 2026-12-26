import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { loadGenerator } from '#generators/loader.mjs';
import { createIncrementalStore } from '#incremental/index.mjs';
import { setConfig } from '#utils/configuration/index.mjs';
import { loadMarkdownPlugins } from '#utils/markdown/plugins.mjs';

import { STABILITY_INDEX_URL } from '../constants.mjs';
import { generate, processChunk } from '../generate.mjs';

const ast = await loadGenerator(import.meta.resolve('../index.mjs'));

// Files are parsed with the pipeline of `ast`
await setConfig({ target: ['ast'] });
await loadMarkdownPlugins(ast);

let dir;

const toPosixPath = value => value.split(sep).join('/');

// Writes `content` to `<name>` in the temp dir and returns the
// `[path, parent]` tuple `processChunk` expects.
const file = async (name, content) => {
  const path = join(dir, name);
  await writeFile(path, content);
  return [toPosixPath(path), toPosixPath(dir)];
};

// Runs a single file through `processChunk` and returns its result entry.
const process = async tuple => {
  const [result] = await processChunk([tuple]);
  return result;
};

before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ast-generate-'));
});

after(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('processChunk', () => {
  describe('MDX detection', () => {
    it('parses a plain .md file as markdown (mdx: false)', async () => {
      const result = await process(await file('plain.md', '# Title\n'));

      assert.strictEqual(result.mdx, false);
    });

    it('parses a .mdx file as MDX (mdx: true)', async () => {
      const result = await process(await file('page.mdx', '# Title\n'));

      assert.strictEqual(result.mdx, true);
    });

    it('reports an MDX syntax error at its line in the file', async () => {
      const broken = await file(
        'broken.mdx',
        '---\ntitle: Broken\n---\n\n# Title\n\nbad <br> here\n'
      );

      await assert.rejects(process(broken), /`<br>` \(7:5/);
    });

    it('lets frontmatter `mdx: true` opt a .md file in', async () => {
      const result = await process(
        await file('optin.md', '---\nmdx: true\n---\n\n# Title\n')
      );

      assert.strictEqual(result.mdx, true);
    });

    it('lets frontmatter `mdx: false` opt a .mdx file out', async () => {
      const result = await process(
        await file('optout.mdx', '---\nmdx: false\n---\n\n# Title\n')
      );

      assert.strictEqual(result.mdx, false);
    });

    it('falls back to the extension when frontmatter fails to parse', async () => {
      // Node.js core uses a non-standard frontmatter dialect; a YAML parse
      // error must not throw and must defer to the `.mdx` extension.
      const result = await process(
        await file('weird.mdx', '---\n: : not: valid: yaml\n---\n\n# Title\n')
      );

      assert.strictEqual(result.mdx, true);
    });

    it('falls back to the extension when frontmatter lacks an mdx key', async () => {
      const result = await process(
        await file('nokey.md', '---\nadded: v1.0.0\n---\n\n# Title\n')
      );

      assert.strictEqual(result.mdx, false);
    });
  });

  describe('output shape', () => {
    it('strips the extension from the relative path', async () => {
      const result = await process(await file('fs.md', '# fs\n'));

      assert.strictEqual(result.path, '/fs');
    });

    it('returns a parsed mdast tree', async () => {
      const result = await process(await file('tree.md', '# Heading\n'));

      assert.strictEqual(result.tree.type, 'root');
      assert.strictEqual(result.tree.children[0].type, 'heading');
    });
  });

  describe('frontmatter handling', () => {
    it('rewrites .md frontmatter into a YAML html comment', async () => {
      const result = await process(
        await file('meta.md', '---\nadded: v1.0.0\n---\n\n# Title\n')
      );

      const html = result.tree.children.find(n => n.type === 'html');
      assert.ok(html, 'expected an html node');
      assert.match(html.value, /<!-- YAML\nadded: v1\.0\.0\n-->/);
    });

    it('re-attaches MDX frontmatter as a leading YAML html node', async () => {
      const result = await process(
        await file('mdxmeta.mdx', '---\nadded: v1.0.0\n---\n\n# Title\n')
      );

      const [first] = result.tree.children;
      assert.strictEqual(first.type, 'html');
      assert.match(first.value, /<!-- YAML\nadded: v1\.0\.0\n-->/);
    });

    it('keeps MDX JSX as expression nodes rather than type annotations', async () => {
      const result = await process(
        await file('jsx.mdx', '# Title\n\n<Foo bar="x" />\n\n{1 + 1}\n')
      );

      const types = result.tree.children.map(n => n.type);
      assert.ok(types.includes('mdxJsxFlowElement'));
      assert.ok(types.includes('mdxFlowExpression'));
    });
  });

  describe('stability index', () => {
    it('rewrites the stability prefix into a link in markdown mode', async () => {
      const result = await process(
        await file('stab.md', '# fs\n\n> Stability: 2 - Stable\n')
      );

      const blockquote = result.tree.children.find(
        n => n.type === 'blockquote'
      );
      const link = blockquote.children[0].children.find(n => n.type === 'link');

      assert.strictEqual(link.url, STABILITY_INDEX_URL);
    });

    it('links the prefix of a stability index that has a type', async () => {
      const result = await process(
        await file('typed.md', '# fs\n\n> Stability: 1 - Use {string}\n')
      );

      const blockquote = result.tree.children.find(
        n => n.type === 'blockquote'
      );

      assert.deepEqual(
        blockquote.children[0].children.map(({ type }) => type),
        ['link', 'text', 'typeAnnotation']
      );
    });

    it('rewrites the stability prefix into a link in MDX mode', async () => {
      const result = await process(
        await file('stab.mdx', '# fs\n\n> Stability: 2 - Stable\n')
      );

      const blockquote = result.tree.children.find(
        n => n.type === 'blockquote'
      );
      const link = blockquote.children[0].children.find(n => n.type === 'link');

      assert.strictEqual(link.url, STABILITY_INDEX_URL);
    });
  });

  describe('stability index of several sections', () => {
    const links = tree => {
      const found = [];
      const walk = node => {
        if (node.type === 'link' && node.url === STABILITY_INDEX_URL) {
          found.push(node.children[0].value);
        }

        for (const child of node.children ?? []) {
          walk(child);
        }
      };

      walk(tree);

      return found;
    };

    it('links the stability index of every section, not the first', async () => {
      const result = await process(
        await file(
          'several.md',
          '# fs\n\n> Stability: 2 - Stable\n\n## a\n\n> Stability: 1.1 - Active\n\n' +
            '* item\n\n  > Stability: 0 - Deprecated\n'
        )
      );

      assert.deepStrictEqual(links(result.tree), [
        'Stability: 2',
        'Stability: 1.1',
        'Stability: 0',
      ]);
    });

    it('leaves a mention outside a block quote as it is', async () => {
      const result = await process(
        await file(
          'mention.md',
          '# fs\n\nMarked Stability: 1 for now.\n\n```text\n> Stability: 1\n```\n\n' +
            '    > Stability: 3\n'
        )
      );

      assert.deepStrictEqual(links(result.tree), []);
      assert.strictEqual(
        result.tree.children.find(n => n.type === 'code').value,
        '> Stability: 1'
      );
    });
  });

  describe('remark plugins', () => {
    before(async () => {
      // Records the file it runs on, and the headings of its document
      await writeFile(
        join(dir, 'recorder.mjs'),
        `export default () => (tree, file) => {
          const headings = tree.children.filter(node => node.type === 'heading');

          tree.data = { recorded: file.path + ':' + headings.length };
        };`
      );

      await loadMarkdownPlugins(ast, {
        remarkPlugins: [pathToFileURL(join(dir, 'recorder.mjs')).href],
      });
    });

    after(() => loadMarkdownPlugins(ast));

    it('run on each whole document, knowing its file', async () => {
      const tuple = await file('plugged.md', '# A\n\n## B\n\n## C\n');

      const { tree } = await process(tuple);

      assert.strictEqual(tree.data.recorded, `${tuple[0]}:3`);
    });

    it('run on MDX documents too', async () => {
      const tuple = await file('plugged.mdx', '# A\n\n<B />\n');

      const { tree } = await process(tuple);

      assert.strictEqual(tree.data.recorded, `${tuple[0]}:1`);
    });
  });

  describe('chunking', () => {
    it('processes every file of the chunk, in order', async () => {
      const a = await file('a.md', '# A\n');
      const c = await file('c.md', '# C\n');

      const results = await processChunk([a, c]);

      assert.strictEqual(results.length, 2);
      assert.strictEqual(results[0].path, '/a');
      assert.strictEqual(results[1].path, '/c');
    });
  });
});

describe('generate', () => {
  it('reads a file several patterns match once', async () => {
    const folder = join(dir, 'overlapping');
    await mkdir(folder);
    await writeFile(join(folder, 'a.md'), '# A\n');
    await writeFile(join(folder, 'b.md'), '# B\n');

    await setConfig({
      target: ['ast'],
      input: [
        toPosixPath(join(folder, '*.md')),
        toPosixPath(join(folder, 'a.md')),
      ],
    });

    let received;
    const worker = {
      async *stream(items) {
        received = items;
        yield [];
      },
    };

    await Array.fromAsync(generate(undefined, worker));

    assert.deepStrictEqual(
      received.map(([child]) => child.split('/').at(-1)),
      ['a.md', 'b.md']
    );
  });

  it('sorts files inside each pattern without reordering configured patterns', async () => {
    const first = join(dir, 'ordered-first');
    const second = join(dir, 'ordered-second');
    await mkdir(first);
    await mkdir(second);

    for (const name of ['z.md', 'a.md', 'm.md']) {
      await writeFile(join(first, name), '# Title\n');
      await writeFile(join(second, name), '# Title\n');
    }

    await setConfig({
      target: ['ast'],
      input: [
        toPosixPath(join(second, '*.md')),
        toPosixPath(join(first, '*.md')),
      ],
    });

    let received;
    const worker = {
      async *stream(items) {
        received = items;
        yield [];
      },
    };

    for await (const chunk of generate(undefined, worker)) {
      assert.deepStrictEqual(chunk, []);
    }

    assert.deepStrictEqual(
      received.map(([child]) =>
        child.replaceAll('\\', '/').split('/').slice(-2).join('/')
      ),
      ['ordered-second', 'ordered-first'].flatMap(parent =>
        ['a.md', 'm.md', 'z.md'].map(name => `${parent}/${name}`)
      )
    );
  });

  it('only parses the files whose content changed in an incremental build', async () => {
    const input = join(dir, 'incremental');
    const output = join(dir, 'incremental-output');
    await mkdir(input);

    await writeFile(join(input, 'a.md'), '# A\n');
    await writeFile(join(input, 'b.md'), '# B\n');

    await setConfig({
      target: ['ast'],
      input: [toPosixPath(join(input, '*.md'))],
    });

    /**
     * Runs an incremental build, through a worker that parses on this thread
     * and notes which files it was given.
     */
    const build = async () => {
      const parsed = [];

      const worker = {
        async *stream(batches) {
          for await (const files of batches) {
            parsed.push(...files.map(([path]) => path.split('/').at(-1)));

            yield await processChunk(files);
          }
        },
      };

      const store = createIncrementalStore({ enabled: true });
      const incremental = await store.section(ast, { output });
      const chunks = await Array.fromAsync(
        generate(undefined, worker, { incremental })
      );

      await store.save();

      return {
        parsed,
        headings: chunks.flat().map(({ tree }) => tree.children[0].depth),
      };
    };

    assert.deepStrictEqual(await build(), {
      parsed: ['a.md', 'b.md'],
      headings: [1, 1],
    });
    assert.deepStrictEqual(await build(), { parsed: [], headings: [1, 1] });

    await writeFile(join(input, 'b.md'), '## B\n');

    assert.deepStrictEqual(await build(), {
      parsed: ['b.md'],
      headings: [1, 2],
    });
  });
});
