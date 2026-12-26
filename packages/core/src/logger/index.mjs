import { createLogger } from './logger.mjs';
import consoleTransport from './transports/console.mjs';

/**
 * @typedef {ReturnType<typeof createLogger>} LoggerInstance
 */

export default createLogger(consoleTransport);
