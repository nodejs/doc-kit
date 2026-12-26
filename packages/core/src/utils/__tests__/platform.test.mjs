import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { supportsRustTooling } from '../platform.mjs';

describe('supportsRustTooling', () => {
  it('is true on x64 and arm64', () => {
    assert.ok(supportsRustTooling({ arch: 'x64', platform: 'linux' }));
    assert.ok(supportsRustTooling({ arch: 'arm64', platform: 'darwin' }));
  });

  it('is false on other architectures', () => {
    for (const arch of ['ppc64', 'riscv64', 's390x']) {
      assert.ok(!supportsRustTooling({ arch, platform: 'linux' }));
    }
  });

  it('is false on SunOS', () => {
    assert.ok(!supportsRustTooling({ arch: 'x64', platform: 'sunos' }));
  });

  it('checks the current platform by default', t => {
    t.mock.property(process, 'arch', 's390x');

    assert.ok(!supportsRustTooling());
  });
});
