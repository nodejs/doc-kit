import * as constants from './constants.mjs';

/**
 * Whether Lightning CSS has a binary for a
 * platform. Where it doesn't, a JavaScript tool takes its place.
 *
 * @param {Pick<NodeJS.Process, 'arch' | 'platform'>} [target] - The current platform by default
 * @returns {boolean}
 */
export const supportsRustTooling = ({ arch, platform } = process) =>
  !constants.RUST_UNSUPPORTED_ARCHITECTURES.includes(arch) &&
  !constants.RUST_UNSUPPORTED_PLATFORMS.includes(platform);
