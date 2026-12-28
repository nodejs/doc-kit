import { once } from 'node:events';
import { createServer } from 'node:http';
import { inspect } from 'node:util';

import serveStatic from 'serve-static';

import { escapeHTMLEntities } from '#utils/unist.mjs';

import { RELOAD_SCRIPT } from './constants.mjs';

/**
 * Creates the server of `doc-kit dev`.
 *
 * @param {import('./types').DevSite} site
 * @returns {import('./types').DevServer}
 */
export const createDevServer = ({ output, render }) => {
  const serveFile = serveStatic(output, { index: false, redirect: false });

  /** @type {Set<import('node:http').ServerResponse>} One per open page */
  const listeners = new Set();

  /** @type {Error | undefined} */
  let failure;

  /**
   * @param {string} url
   * @returns {Promise<{ status: number, html: string }>} The page, or why it can't be shown
   */
  const getPage = async url => {
    try {
      if (failure) {
        throw failure;
      }

      const [path] = url.slice(1).split('?');
      const page = await render(decodeURIComponent(path));

      return page ?? { status: 404, html: 'Not found' };
    } catch (error) {
      const html = `<!doctype html><title>Error</title><pre>${escapeHTMLEntities(inspect(error))}</pre>`;

      return { status: 500, html };
    }
  };

  const server = createServer((request, response) => {
    if (request.headers.accept === 'text/event-stream') {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      response.flushHeaders();

      listeners.add(response);
      response.once('close', () => listeners.delete(response));

      return;
    }

    serveFile(request, response, async () => {
      const { status, html } = await getPage(request.url);

      response.writeHead(status, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      response.end(html + RELOAD_SCRIPT);
    });
  });

  return {
    /** @type {import('./types').DevServer['refresh']} */
    refresh(error) {
      failure = error;

      for (const listener of listeners) {
        listener.write('data: reload\n\n');
      }
    },

    /** @type {import('./types').DevServer['listen']} */
    async listen(options) {
      server.listen(options);

      await once(server, 'listening');

      return `http://${options.host}:${server.address().port}/`;
    },
  };
};
