/**
 * Whether Lightning CSS has a binary for a platform. Where it doesn't, a
 * JavaScript tool takes its place.
 *
 * @param {Pick<NodeJS.Process, 'arch' | 'platform'>} [target] - The current platform by default
 * @returns {boolean}
 */
export const supportsRustTooling = ({ arch, platform } = process) =>
  platform !== 'sunos' &&
  arch !== 'ppc64' &&
  arch !== 'riscv64' &&
  arch !== 's390x';
