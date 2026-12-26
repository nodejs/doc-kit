import { styleText } from 'node:util';

import { prettifyLevel } from '#logger/utils/colors.mjs';
import { prettifyTimestamp } from '#logger/utils/time.mjs';

/**
 * Logs a formatted message to stdout for human-friendly CLI output.
 *
 * It is one write, so that the messages of worker threads don't interleave.
 *
 * @param {import('../types').TransportContext} context
 * @returns {void}
 */
const console = ({ level, message, timestamp, metadata = {}, module }) => {
  const { file, stack, ...rest } = metadata;

  let line = `[${prettifyTimestamp(timestamp)}] ${prettifyLevel(level)}`;

  if (module) {
    line += ` (${module})`;
  }

  line += `: ${message}`;

  if (file) {
    line += ` at ${file.path}`;
  }

  if (file?.position) {
    line += `(${file.position.start.line}:${file.position.end.line})`;
  }

  // Print remaining metadata inline in purple
  if (Object.keys(rest).length > 0) {
    line += ` ${styleText('magenta', JSON.stringify(rest))}`;
  }

  line += '\n';

  if (stack) {
    line += `${stack}\n`;
  }

  process.stdout.write(line);
};

export default console;
