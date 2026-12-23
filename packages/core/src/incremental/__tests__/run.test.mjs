'use strict';

import assert from 'node:assert/strict';
import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, afterEach, describe, it } from 'node:test';

import { writeFile as writeOutput } from '#utils/file.mjs';

import { openRun } from '../run.mjs';

describe('openRun', () => {
  let directory;
  let output;
  let source;
  let theme;
  let configuration;

  const isUpToDate = (changes = {}) =>
    openRun({ ...configuration, ...changes }).isUpToDate();

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'doc-kit-run-'));
    output = join(directory, 'out');
    source = join(directory, 'fs.md');
    theme = join(directory, 'theme.css');

    await writeFile(source, '# fs');
    await writeFile(theme, 'body {}');
    await utimes(theme, 10, 10);
    await writeOutput(join(output, 'fs.html'), 'fs');

    const config = { input: [join(directory, '*.md')], output };

    configuration = {
      experimentalIncremental: true,
      discardResults: true,
      target: ['html'],
      global: config,
      html: { ...config, title: 'Docs' },
    };
  });

  afterEach(() => rm(directory, { recursive: true, force: true }));

  it('only opens when the results are discarded and the configuration can be compared', () => {
    assert.equal(
      openRun({ ...configuration, experimentalIncremental: false }),
      undefined
    );
    assert.equal(
      openRun({ ...configuration, discardResults: false }),
      undefined
    );
    assert.equal(
      openRun({ ...configuration, html: { bundler: { compile() {} } } }),
      undefined
    );
  });

  it('is up to date after a run, until something it read or wrote changes', async () => {
    const before = await isUpToDate();

    assert.equal(before, false);

    await openRun(configuration).save([theme]);

    const after = await isUpToDate();

    assert.equal(after, true);
  });

  for (const [change, apply] of Object.entries({
    'an edited source': () => writeFile(source, '# File system'),
    'an added source': () => writeFile(join(directory, 'os.md'), '# os'),
    'an edited tracked file': () => writeFile(theme, 'body { color: red }'),
    'an output another build wrote': () =>
      writeFile(join(output, 'fs.html'), 'other'),
    'a removed output': () => rm(join(output, 'fs.html')),
  })) {
    it(`is not up to date after ${change}`, async () => {
      await openRun(configuration).save([theme]);
      await apply();

      const upToDate = await isUpToDate();

      assert.equal(upToDate, false);
    });
  }

  it('is not up to date with another configuration', async () => {
    await openRun(configuration).save([]);

    const upToDate = await isUpToDate({ target: ['json'] });

    assert.equal(upToDate, false);
  });

  it('saves nothing for a remote file, or one edited during the build', async () => {
    await openRun(configuration).save(['https://nodejs.org/type-map.json']);

    const afterRemote = await isUpToDate();

    assert.equal(afterRemote, false);

    const run = openRun(configuration);
    const later = Date.now() / 1000 + 60;

    await utimes(theme, later, later);
    await run.save([theme]);

    const afterEdit = await isUpToDate();

    assert.equal(afterEdit, false);
  });
});
