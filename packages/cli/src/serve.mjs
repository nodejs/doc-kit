import { createServer } from 'node:http';

import serveStatic from 'serve-static';

/**
 * Serves static files from a directory, answering missing paths with the
 * `404.html` at its root, if there is one.
 *
 * @param {string} directory - The directory to serve files from
 * @param {{ host?: string, port?: number | string }} [options] - Where to listen
 * @returns {Promise<import('node:http').Server>} The listening server
 */
export const serve = (directory, { host = 'localhost', port = 3000 } = {}) => {
  const serveFile = serveStatic(directory);

  const server = createServer((request, response) =>
    serveFile(request, response, () => {
      request.url = '/404.html';
      response.statusCode = 404;

      serveFile(request, response, () => response.end('Not Found'));
    })
  );

  return new Promise((resolve, reject) => {
    server.on('error', reject);
    // As an object, since a `port` that isn't one would be taken for a path
    server.listen({ port, host }, () => resolve(server));
  });
};
