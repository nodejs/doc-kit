// How long to wait for more changes before building again, in milliseconds
export const REBUILD_DELAY = 50;

// Added to every page, to wait to be told to reload. The server tells these
// requests apart by their type, so a page or a file can have the same path
export const RELOAD_SCRIPT = `<script>new EventSource('/__events').onmessage = () => location.reload();</script>`;

// Not watched, by path relative to the watched directory: dependencies, hidden
// files except for `.env` ones, which bundlers read, logs, and temporary files
export const IGNORED_FILES =
  /(^|[\\/])(node_modules|\.(?!env)[^\\/]+)([\\/]|$)|(\.log|\.tmp|~)$/;
