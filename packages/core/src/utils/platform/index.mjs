import * as constants from './constants.mjs';

/**
 * Whether our Rust-based tools (satteri, Lightning CSS) have a binary for a
 * platform. Where they don't, a JavaScript one takes their place.
 *
 * @param {Pick<NodeJS.Process, 'arch' | 'platform'>} [target] - The current platform by default
 * @returns {boolean}
 */
export const supportsRustTooling = ({ arch, platform } = process) =>
  !constants.RUST_UNSUPPORTED_ARCHITECTURES.includes(arch) &&
  !constants.RUST_UNSUPPORTED_PLATFORMS.includes(platform);
