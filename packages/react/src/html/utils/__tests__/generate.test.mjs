import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { setConfig } from '@doc-kit/core/utils/configuration/index.mjs';

import createProgramBuilder from '../generate.mjs';

describe('buildLibraryProgram', () => {
  it('replaces a built-in component with the configured one', async () => {
    const config = await setConfig({
      target: ['html'],
      version: 'v22.0.0',
      changelog: [],
      generators: { html: {} },
    });

    config.html.components = { CodeBox: '/my/CodeBox.jsx' };

    const imported = createProgramBuilder()
      .buildLibraryProgram()
      .split('\n')
      .filter(line => line.startsWith('import CodeBox '));

    assert.deepEqual(imported, ['import CodeBox from "/my/CodeBox.jsx";']);
  });
});
