// The architectures our Rust-based tools (satteri, Lightning CSS) have no
// binaries for. Node.js builds its docs on them too
export const RUST_UNSUPPORTED_ARCHITECTURES = ['ppc64', 'riscv64', 's390x'];

// The operating systems they have no binaries for, on any architecture
export const RUST_UNSUPPORTED_PLATFORMS = ['sunos'];
