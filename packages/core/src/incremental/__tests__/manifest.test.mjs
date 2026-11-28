'use strict';

import assert from 'node:assert/strict';
import { mkdtempDisposable } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { writeFile } from '#utils/file.mjs';

import { loadManifest, manifestPath, saveManifest } from '../manifest.mjs';

describe('loadManifest', () => {
  it('reads back what was saved, and treats an unusable manifest as empty', async () => {
    await using directory = await mkdtempDisposable(
      join(tmpdir(), 'doc-kit-manifest-')
    );

    const output = directory.path;
    const saved = { html: { k: { 'a.html': '1:1' } } };

    assert.deepEqual(await loadManifest(output), {});

    await saveManifest(output, saved);
    assert.deepEqual(await loadManifest(output), saved);

    await writeFile(manifestPath(output), '{ not json');
    assert.deepEqual(await loadManifest(output), {});
  });
});
