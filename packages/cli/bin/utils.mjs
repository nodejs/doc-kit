import logger from '@doc-kit/core/logger/index.mjs';
import { InputError } from '@doc-kit/core/utils/validation.mjs';

/**
 * Wraps a function to catch both synchronous and asynchronous errors.
 *
 * @param {Function} fn - The function to wrap. Can be synchronous or return a Promise.
 * @returns {Function} A new function that handles errors and logs them.
 */
export const errorWrap =
  fn =>
  async (...args) => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof InputError) {
        // Its stack only leads into doc-kit
        logger.error(error.message);
        logger.debug(error);
      } else {
        logger.error(error);
      }

      process.exit(1);
    }
  };
