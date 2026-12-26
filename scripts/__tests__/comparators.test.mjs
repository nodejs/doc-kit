import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { describe, it } from 'node:test';
import { promisify } from 'node:util';

const executeFile = promisify(execFile);
const comparatorDirectory = join(import.meta.dirname, '../comparators');

const createDirectories = async t => {
  const root = await mkdtemp(join(tmpdir(), 'doc-kit-'));
  const base = join(root, 'base');
  const head = join(root, 'head');

  await Promise.all([
    mkdir(base, { recursive: true }),
    mkdir(head, { recursive: true }),
  ]);
  t.after(() => rm(root, { recursive: true, force: true }));

  return { base, head };
};

const runComparator = async (name, base, head) => {
  const { stdout } = await executeFile(
    process.execPath,
    [join(comparatorDirectory, `${name}.mjs`)],
    {
      env: { ...process.env, BASE: base, HEAD: head, GENERATOR: 'test' },
    }
  );

  return stdout;
};

describe('file-size comparator', () => {
  it('reports output changes', async t => {
    const { base, head } = await createDirectories(t);

    await Promise.all([
      writeFile(join(base, 'result.txt'), 'base', 'utf8'),
      writeFile(join(head, 'result.txt'), 'a larger result', 'utf8'),
    ]);

    const result = await runComparator('file-size', base, head);

    assert.equal(result.match(/## `test` Generator/g)?.length, 1);
    assert.match(result, /Output size:.*1 file changed · net \+11\.00 B/);
    assert.match(result, /<summary>File size details<\/summary>/);
    assert.match(
      result,
      /\| File \| Main \| PR \| Change \|\n\| --- \| ---: \| ---: \| ---: \|/
    );
    assert.match(result, /`result\.txt`/);
  });

  it('is silent for insignificant changes', async t => {
    const { base, head } = await createDirectories(t);
    const [baseAssets, headAssets] = [base, head].map(dir =>
      join(dir, 'assets')
    );

    await Promise.all([mkdir(baseAssets), mkdir(headAssets)]);
    await Promise.all([
      writeFile(join(base, 'page.html'), 'a'.repeat(1000), 'utf8'),
      writeFile(join(head, 'page.html'), 'a'.repeat(1040), 'utf8'),
      writeFile(join(baseAssets, 'Layout-D9uUmzX3.js'), 'x', 'utf8'),
      writeFile(join(headAssets, 'Layout-Zxx8PcGH.js'), 'x', 'utf8'),
    ]);

    const result = await runComparator('file-size', base, head);

    assert.equal(result, '');
  });

  it('reports ambiguous hashed asset additions', async t => {
    const { base, head } = await createDirectories(t);
    const [baseAssets, headAssets] = [base, head].map(dir =>
      join(dir, 'assets')
    );

    await Promise.all([mkdir(baseAssets), mkdir(headAssets)]);
    await Promise.all([
      writeFile(join(baseAssets, 'chunk-Aaaaaaaa.js'), 'a'.repeat(102400)),
      writeFile(join(headAssets, 'chunk-Aaaaaaaa.js'), 'a'.repeat(102400)),
      writeFile(join(headAssets, 'chunk-Bbbbbbbb.js'), 'b'.repeat(1024)),
    ]);

    const result = await runComparator('file-size', base, head);

    assert.match(result, /Output size:.*1 file changed · net \+1\.00 KB/);
    assert.ok(
      result.includes(
        `| \`assets${sep}chunk-Bbbbbbbb.js\` | — | 1.00 KB | +1.00 KB |`
      )
    );
  });

  it('reports large absolute changes', async t => {
    const { base, head } = await createDirectories(t);

    await Promise.all([
      writeFile(join(base, 'page.html'), 'a'.repeat(1024 * 1024), 'utf8'),
      writeFile(join(head, 'page.html'), 'a'.repeat(1034 * 1024), 'utf8'),
    ]);

    const result = await runComparator('file-size', base, head);

    assert.match(result, /`page\.html` \| 1\.00 MB \| 1\.01 MB \| \+10\.00 KB/);
  });
});

describe('object comparator', () => {
  it('is silent when output matches', async t => {
    const { base, head } = await createDirectories(t);

    await Promise.all([
      writeFile(join(base, 'result.json'), '{"value":true}', 'utf8'),
      writeFile(join(head, 'result.json'), '{"value":true}', 'utf8'),
    ]);

    const result = await runComparator('object-assertion', base, head);

    assert.equal(result, '');
  });
});

describe('comparators', () => {
  it('report added and removed output files', async t => {
    const { base, head } = await createDirectories(t);
    const baseOutput = join(base, 'generator');
    const headOutput = join(head, 'generator');

    await Promise.all([mkdir(baseOutput), mkdir(headOutput)]);
    await Promise.all([
      writeFile(join(baseOutput, 'removed.json'), '{"old":true}', 'utf8'),
      writeFile(join(headOutput, 'added.json'), '{"new":true}', 'utf8'),
      writeFile(join(head, 'comparison.txt'), '', 'utf8'),
    ]);

    const [sizes, objects] = await Promise.all([
      runComparator('file-size', base, head),
      runComparator('object-assertion', base, head),
    ]);

    assert.match(sizes, /2 files changed/);
    const added = `generator${sep}added.json`;
    const removed = `generator${sep}removed.json`;
    const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    assert.match(
      sizes,
      new RegExp(`\`${escapeRegExp(added)}\` \\| — \\| 12\\.00 B`)
    );
    assert.match(
      sizes,
      new RegExp(`\`${escapeRegExp(removed)}\` \\| 12\\.00 B \\| —`)
    );
    assert.match(objects, new RegExp(`\`${escapeRegExp(added)}\` added`));
    assert.match(objects, new RegExp(`\`${escapeRegExp(removed)}\` removed`));
    assert.doesNotMatch(sizes, /comparison\.txt|4\.00 KB/);
    assert.doesNotMatch(objects, /comparison\.txt/);
  });
});
