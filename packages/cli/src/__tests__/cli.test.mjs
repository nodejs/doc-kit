import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { after, before, describe, it } from 'node:test';

const CLI = join(import.meta.dirname, '../../bin/cli.mjs');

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

  it('rejects an invalid --port', async () => {
    const { code, stdout, stderr } = await run('dev', '--port', 'abc');

    assert.equal(code, 1);
    assert.match(stdout + stderr, /argument 'abc' is invalid/);
  });

  it('fails when `dev` has no target it can serve', async () => {
    const { code, stdout, stderr } = await run(
      'dev',
      '-t',
      'json',
      '-i',
      '*.md'
    );

    assert.equal(code, 1);
    assert.match(stdout + stderr, /needs a target it can serve/);
  });

  // Windows has no signals to handle
  const skip = process.platform === 'win32';

  it('exits, rather than being killed, on Ctrl+C', { skip }, async () => {
    await writeFile(join(cwd, 'index.md'), '# Title');

    const child = spawn(
      process.execPath,
      [CLI, 'dev', '-t', 'html', '-i', '*.md', '--port', '0'],
      { cwd }
    );

    for await (const line of createInterface({ input: child.stdout })) {
      if (line.includes('Serving at')) {
        break;
      }
    }

    child.kill('SIGINT');

    const [code] = await once(child, 'exit');

    assert.equal(code, 130);
  });
});
