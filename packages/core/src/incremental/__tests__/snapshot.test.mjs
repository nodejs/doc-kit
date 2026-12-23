'use strict';

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  isModifiedSince,
  isUnchanged,
  listFiles,
  listInstallMarkers,
  listRecursively,
  takeSnapshot,
} from '../snapshot.mjs';

describe('snapshots', () => {
  let directory;
  let file;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'doc-kit-snapshot-'));
    file = join(directory, 'a.txt');

    await writeFile(file, 'a');
  });

  afterEach(() => rm(directory, { recursive: true, force: true }));

  it('holds while nothing changes', () => {
    assert.ok(isUnchanged(takeSnapshot([file, directory])));
  });

  it('notices a changed, a removed and an added file', async () => {
    const missing = join(directory, 'b.txt');
    const changed = takeSnapshot([file]);
    const added = takeSnapshot([missing]);

    await writeFile(file, 'longer');
    await writeFile(missing, 'b');

    assert.equal(isUnchanged(changed), false);
    assert.equal(isUnchanged(added), false);

    const removed = takeSnapshot([file]);

    await rm(file);

    assert.equal(isUnchanged(removed), false);
  });

  it('notices a file replaced by one of the same size and modification time', async () => {
    const { atime, mtime } = await stat(file);
    const snapshot = takeSnapshot([file]);

    await writeFile(file, 'b');
    await utimes(file, atime, mtime);

    assert.equal(isUnchanged(snapshot), false);
  });

  it('lists a directory with everything under it, hidden files included', async () => {
    const nested = join(directory, '.nested');

    await mkdir(nested);
    await writeFile(join(nested, 'c.txt'), 'c');

    assert.deepEqual(listRecursively(directory).toSorted(), [
      directory,
      nested,
      join(nested, 'c.txt'),
      file,
    ]);
    assert.deepEqual(listRecursively(file), [file]);
    assert.deepEqual(listFiles(directory).toSorted(), [
      join(nested, 'c.txt'),
      file,
    ]);
    assert.deepEqual(listFiles(join(directory, 'none')), []);
  });

  it('lists install markers for a directory and each one above it', () => {
    const markers = listInstallMarkers(directory);

    assert.ok(
      markers.includes(join(directory, 'node_modules', '.modules.yaml'))
    );
    assert.ok(
      markers.includes(join(tmpdir(), 'node_modules', '.package-lock.json'))
    );
  });

  it('tells what was modified after a point in time', async () => {
    await utimes(file, 10, 10);

    assert.equal(
      isModifiedSince([file, join(directory, 'none')], 11_000),
      false
    );
    assert.equal(isModifiedSince([file], 9_000), true);
  });
});
