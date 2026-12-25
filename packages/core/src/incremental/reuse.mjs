'use strict';

import { createChannel } from '#utils/channel.mjs';
import { isAsyncIterable } from '#utils/misc.mjs';

import { trace } from './hash.mjs';

/**
 * @param {{ result?: unknown, ready?: true }} slot
 * @param {() => Promise<unknown>} load
 */
const loadInto = async (slot, load) => {
  try {
    slot.result = await load();
    slot.ready = true;
  } catch {
    // Left waiting, so the result is made again
  }
};

/**
 * Yields one result per item, in the items' order: the stored one when there
 * is one, otherwise the one `make` yields for it. `make` runs alongside, so
 * the results ahead of an item still being made are yielded without waiting
 * for it.
 *
 * @template T, R
 * @param {Array<T> | AsyncIterable<Array<T>>} items
 * @param {(stale: AsyncIterable<Array<T>>) => AsyncIterable<Array<R>>} make
 * @param {object} options
 * @param {string} options.name - The generator's, for errors
 * @param {(item: T) => Promise<{ key: string, load?: () => Promise<R> }>} options.open -
 * An item's key and, when a result is stored for it, how to load it. A result
 * that fails to load is made again
 * @param {(key: string, result: R) => Promise<void> | undefined} options.save
 * @yields {Array<R>}
 */
export async function* reuseResults(items, make, { name, open, save }) {
  /**
   * One per item not yielded yet, in order.
   *
   * @type {Array<{ key: string, result?: R, ready?: true }>}
   */
  const slots = [];

  // The slots waiting for a result from `make`, in order
  const making = [];

  // Runs of leading slots whose results are ready
  const runs = createChannel();

  /**
   * Hands over every slot ahead of the first one still waiting.
   */
  const flush = () => {
    const waiting = slots.findIndex(slot => !slot.ready);
    const run = slots.splice(0, waiting === -1 ? slots.length : waiting);

    if (run.length > 0) {
      runs.push(run);
    }
  };

  /**
   * Creates a slot for each item, and loads the stored results.
   *
   * @yields {Array<T>} Each batch's items without a result
   */
  async function* staleItems() {
    for await (const batch of isAsyncIterable(items) ? items : [items]) {
      const opened = await Promise.all(batch.map(open));
      const added = opened.map(({ key }) => ({ key }));

      slots.push(...added);

      await Promise.all(
        opened.map(({ load }, index) => load && loadInto(added[index], load))
      );

      const stale = batch.filter((_, index) => !added[index].ready);

      making.push(...added.filter(slot => !slot.ready));

      flush();

      if (stale.length > 0) {
        yield stale;
      }
    }
  }

  /**
   * Gives the results from `make` to their slots, and stores them.
   */
  const fill = async () => {
    try {
      for await (const results of make(staleItems())) {
        if (results.length > making.length) {
          throw new Error(
            `"${name}" made more results than it was given items`
          );
        }

        const made = making.splice(0, results.length);

        await Promise.all(
          made.map(async (slot, index) => {
            await save(slot.key, results[index]);

            Object.assign(slot, { result: results[index], ready: true });
          })
        );

        flush();
      }

      if (making.length > 0) {
        throw new Error(`"${name}" made fewer results than it was given items`);
      }
    } finally {
      runs.end();
    }
  };

  const filling = fill();

  // Rethrown below, after the results that preceded the failure
  filling.catch(() => {});

  for await (const run of runs) {
    for (const { key, result } of run) {
      trace(result, key);
    }

    yield run.map(({ result }) => result);
  }

  await filling;
}
