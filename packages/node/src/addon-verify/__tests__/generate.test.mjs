import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';

import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';
import { u } from 'unist-builder';

import { generate } from '../generate.mjs';

const config = await setConfig({ target: ['addon-verify'] });

/**
 * A section of the addons document, as `metadata` gives it.
 *
 * @param {string} name - The heading's text
 * @param {...string} codeBlocks - The code of its code blocks
 */
const section = (name, ...codeBlocks) => ({
  heading: { depth: 2, data: { name } },
  content: u('root', [
    u('heading', { depth: 2 }, [u('text', name)]),
    ...codeBlocks.map(value => u('code', value)),
  ]),
});

const ADDON = '// addon.cc\n#include <node.h>';
const TEST = "// test.js\nrequire('./build/Release/addon');";

describe('addon-verify generate', () => {
  let parent;

  before(async () => {
    parent = await mkdtemp(join(tmpdir(), 'doc-kit-addon-verify-'));
  });

  beforeEach(() => {
    config['addon-verify'].output = join(parent, crypto.randomUUID(), 'out');
  });

  after(() => rm(parent, { recursive: true, force: true }));

  /**
   * The files written, by their path under the output directory's parent.
   */
  const written = async () => {
    const root = dirname(config['addon-verify'].output);
    const names = await readdir(root, { recursive: true, withFileTypes: true });

    return names
      .filter(entry => entry.isFile())
      .map(entry =>
        join(entry.parentPath, entry.name)
          .slice(root.length + 1)
          .replaceAll('\\', '/')
      )
      .sort();
  };

  it('writes each buildable section to a numbered folder', async () => {
    const files = await generate([
      section('Hello world', ADDON, TEST),
      section('Only C++', ADDON),
      section('Function arguments', ADDON, '// util.h\n#pragma once', TEST),
    ]);

    assert.deepEqual(
      files.map(example => example.map(({ name }) => name)),
      [
        ['addon.cc', 'test.js', 'binding.gyp'],
        ['addon.cc', 'util.h', 'test.js', 'binding.gyp'],
      ]
    );

    assert.deepEqual(await written(), [
      'out/01_hello_world/addon.cc',
      'out/01_hello_world/binding.gyp',
      'out/01_hello_world/test.js',
      'out/02_function_arguments/addon.cc',
      'out/02_function_arguments/binding.gyp',
      'out/02_function_arguments/test.js',
      'out/02_function_arguments/util.h',
    ]);

    assert.equal(
      await readFile(
        join(config['addon-verify'].output, '01_hello_world', 'addon.cc'),
        'utf8'
      ),
      ADDON
    );
  });

  it('ignores code blocks that name no file on their first line', async () => {
    const files = await generate([
      section(
        'Hello world',
        ADDON,
        TEST,
        'npm install',
        '//addon.cc\nint a;',
        '// other.cc (C++)\nint b;',
        '//\nmain.cc\nint c;',
        '// alone.cc'
      ),
    ]);

    assert.deepEqual(
      files[0].map(({ name }) => name),
      ['addon.cc', 'test.js', 'binding.gyp']
    );
  });

  it('shares a folder between sections of the same name', async () => {
    const files = await generate([
      section('Shared', ADDON),
      section('Shared', TEST),
    ]);

    assert.deepEqual(
      files[0].map(({ name }) => name),
      ['addon.cc', 'test.js', 'binding.gyp']
    );
  });

  it('writes nothing without an output directory', async () => {
    const root = dirname(config['addon-verify'].output);

    config['addon-verify'].output = undefined;

    const files = await generate([section('Hello world', ADDON, TEST)]);

    assert.equal(files.length, 1);
    await assert.rejects(readdir(root), { code: 'ENOENT' });
  });
});
