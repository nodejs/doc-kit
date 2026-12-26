import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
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

  it('reports a missing target and input', async () => {
    const { code, stdout, stderr } = await run('generate');
    const output = stdout + stderr;

    assert.equal(code, 1);
    assert.match(output, /Both a `target` and an `input` must be provided/);
  });

  it('reports a missing directory to preview', async () => {
    const { code, stdout, stderr } = await run('preview');
    const output = stdout + stderr;

    assert.equal(code, 1);
    assert.match(output, /Nothing to serve/);
  });

  it('reports a missing --output directory to preview, rather than building', async () => {
    const { code, stdout, stderr } = await run('preview', '-o', 'missing');
    const output = stdout + stderr;

    assert.equal(code, 1);
    assert.match(output, /Nothing to serve: `missing` does not exist/);
  });

  it('rejects an invalid --port', async () => {
    const { code, stdout, stderr } = await run('preview', '--port', 'abc');

    assert.equal(code, 1);
    assert.match(stdout + stderr, /Invalid port/);
  });
});
