// Matches a first line that names the block's file, like `// addon.cc`
export const EXTRACT_CODE_FILENAME_COMMENT =
  /^\/\/[ \t]+(.*\.(?:cc|h|js))[\r\n]/;
