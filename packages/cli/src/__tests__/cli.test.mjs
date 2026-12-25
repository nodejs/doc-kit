import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../../bin/cli.mjs', import.meta.url));

describe('doc-kit', () => {
  let cwd;

  /**
   * Runs the CLI in the temporary directory.
   *
   * @param {...string} args
   * @returns {Promise<{ code: number, stdout: string, stderr: string }>}
   */
  const run = (...args) =>
    new Promise(resolve => {
      execFile(
        process.execPath,
        [CLI, ...args],
        { cwd },
        (error, stdout, stderr) =>
          resolve({ code: error ? error.code : 0, stdout, stderr })
      );
    });

  before(async () => {
    cwd = await mkdtemp(join(tmpdir(), 'doc-kit-cli-'));
  });

  after(() => rm(cwd, { recursive: true, force: true }));

  it('reports a missing target and input without a stack trace', async () => {
    const { code, stdout, stderr } = await run('generate');
    const output = stdout + stderr;

    assert.equal(code, 1);
    assert.match(output, /Both a `target` and an `input` must be provided/);
    assert.doesNotMatch(output, /\n\s+at /);
  });

  it('reports a missing directory to preview without a stack trace', async () => {
    const { code, stdout, stderr } = await run('preview');
    const output = stdout + stderr;

    assert.equal(code, 1);
    assert.match(output, /Nothing to serve/);
    assert.doesNotMatch(output, /\n\s+at /);
  });

  it('reports a missing --output directory to preview, rather than building', async () => {
    const { code, stdout, stderr } = await run('preview', '-o', 'missing');
    const output = stdout + stderr;

    assert.equal(code, 1);
    assert.match(output, /Nothing to serve: `missing` does not exist/);
  });

  it('keeps the stack trace of an unexpected error', async () => {
    await writeFile(join(cwd, 'broken.mjs'), 'throw new Error("boom");');

    const { code, stdout, stderr } = await run(
      'generate',
      '-t',
      './broken.mjs',
      '-i',
      '*.md'
    );
    const output = stdout + stderr;

    assert.equal(code, 1);
    assert.match(output, /boom/);
    assert.match(output, /\n\s+at /);
  });

  it('rejects an invalid --port', async () => {
    const { code, stderr } = await run('preview', '--port', 'abc');

    assert.equal(code, 1);
    assert.match(stderr, /Invalid port/);
  });
});
