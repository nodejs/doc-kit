'use strict';

import assert from 'node:assert/strict';
import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { coerce } from 'semver';

import { loadGenerators } from '#generators/loader.mjs';
import { writeFile as writeOutput } from '#utils/file.mjs';

import { openRun } from '../run.mjs';

describe('openRun', () => {
  let directory;
  let output;
  let source;
  let theme;
  let configuration;
  let generators;

  /**
   * Writes a generator to a file and loads it.
   */
  const load = async (path, incremental = '{ pure: true }') => {
    const file = join(directory, path);

    await writeOutput(
      file,
      `export default { name: 'html', incremental: ${incremental}, generate() {} };`
    );

    return loadGenerators([file]);
  };

  const open = (changes = {}) =>
    openRun({ ...configuration, ...changes }, generators);

  const isUpToDate = async changes => {
    const run = await open(changes);

    return run.isUpToDate();
  };

  const save = async (...tracked) => {
    const run = await open();

    await run.save(tracked);
  };

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'doc-kit-run-'));
    output = join(directory, 'out');
    source = join(directory, 'fs.md');
    theme = join(directory, 'theme.css');
    generators = await load('node_modules/html/index.mjs');

    await writeFile(source, '# fs');
    await utimes(source, 10, 10);
    await writeFile(theme, 'body {}');
    await utimes(theme, 10, 10);
    await writeOutput(join(output, 'fs.html'), 'fs');

    const config = { input: [join(directory, '*.md')], output };

    configuration = {
      experimentalIncremental: true,
      discardResults: true,
      target: ['html'],
      global: { ...config, version: coerce('26.0.0') },
      html: { ...config, title: 'Docs' },
    };
  });

  afterEach(() => rm(directory, { recursive: true, force: true }));

  for (const [reason, changes] of Object.entries({
    'incremental building is off': { experimentalIncremental: false },
    'the results are read': { discardResults: false },
    'the configuration holds a function': {
      html: { bundler: { compile() {} } },
    },
    'the configuration holds a class instance': {
      html: { bundler: new (class Bundler {})() },
    },
    'a Markdown plugin is a local file': {
      html: { markdown: { remarkPlugins: [['file:///docs/plugin.mjs', {}]] } },
    },
  })) {
    it(`does not open when ${reason}`, async () => {
      const run = await open(changes);

      assert.equal(run, undefined);
    });
  }

  it('does not open with a generator that is local or not pure', async () => {
    generators = await load('local.mjs');

    const local = await open();

    assert.equal(local, undefined);

    generators = await load('node_modules/other/index.mjs', '{}');

    const impure = await open();

    assert.equal(impure, undefined);
  });

  it('opens with installed Markdown plugins', async () => {
    const plugin = 'file:///docs/node_modules/remark-math/index.js';
    const run = await open({ html: { markdown: { remarkPlugins: [plugin] } } });

    assert.ok(run);
  });

  it('is up to date after a run, until something it read or wrote changes', async () => {
    const before = await isUpToDate();

    assert.equal(before, false);

    await save(theme);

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
    'an updated generator': () => load('node_modules/html/index.mjs'),
  })) {
    it(`is not up to date after ${change}`, async () => {
      await save(theme);
      await apply();

      const upToDate = await isUpToDate();

      assert.equal(upToDate, false);
    });
  }

  it('is not up to date with another configuration', async () => {
    await save();

    const upToDate = await isUpToDate({ target: ['json'] });

    assert.equal(upToDate, false);
  });

  it('is not up to date with another environment', async context => {
    await save();

    process.env.VITE_DOC_KIT_TEST = 'on';
    context.after(() => delete process.env.VITE_DOC_KIT_TEST);

    const upToDate = await isUpToDate();

    assert.equal(upToDate, false);
  });

  it('saves nothing for a remote file', async () => {
    await save('https://nodejs.org/type-map.json');

    const upToDate = await isUpToDate();

    assert.equal(upToDate, false);
  });

  for (const [kind, path] of Object.entries({
    source: () => source,
    'tracked file': () => theme,
  })) {
    it(`saves nothing when a ${kind} is edited during the build`, async () => {
      const run = await open();
      const later = Date.now() / 1000 + 60;

      await utimes(path(), later, later);
      await run.save([theme]);

      const upToDate = await isUpToDate();

      assert.equal(upToDate, false);
    });
  }
});
