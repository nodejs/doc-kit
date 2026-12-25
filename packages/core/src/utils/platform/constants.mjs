// The architectures our Rust-based tools (satteri, Lightning CSS) have binaries
// for. Node.js builds its docs on others too, such as ppc64, riscv64 and s390x
export const RUST_ARCHITECTURES = ['x64', 'arm64'];

// The operating systems they have no binaries for, on any architecture
export const RUST_UNSUPPORTED_PLATFORMS = ['sunos'];
