import { createCache } from './caching.mjs';
import {
  loadGenerators,
  resolveGeneratorSpecifier,
} from './generators/loader.mjs';
import { resolvePipeline } from './generators/pipeline.mjs';
import { createIncrementalStore } from './incremental/index.mjs';
import logger from './logger/index.mjs';
import createWorkerPool from './threading/index.mjs';
import createParallelWorker from './threading/parallel.mjs';
import { once } from './utils/generators.mjs';
import { isAsyncIterable } from './utils/misc.mjs';

const generatorsLogger = logger.child('generators');

/**
 * Creates a generator orchestration system that manages the execution of
 * documentation generators in dependency order, with support for parallel
 * processing and streaming results.
 */
const createGenerator = () => {
  // Owns all caching: generator results, stream collection, and the
  // consumer-count bookkeeping that drives eviction. Each run gets its own.
  let cache;

  /** @type {import('piscina').Piscina} */
  let pool;

  /** @type {import('./incremental/types').IncrementalStore} */
  let incremental;

  /**
   * Gets the input from a dependency generator, collected or streamed.
   *
   * @param {string | undefined} dependsOn - Resolved dependency specifier
   * @param {boolean} [streamsInput] - Whether to give it as an async iterable
   * of its chunks
   * @param {number} threads - The number of threads the run uses
   * @returns {Promise<unknown>}
   */
  const getDependencyInput = async (dependsOn, streamsInput, threads) => {
    if (!dependsOn) {
      return undefined;
    }

    if (!streamsInput) {
      return cache.consume(dependsOn);
    }

    if (threads > 1) {
      return cache.stream(dependsOn);
    }

    // With one thread nothing runs alongside, so streaming would only keep
    // every stage's data alive at once: the input is collected whole first,
    // and given as its only chunk
    const whole = await cache.consume(dependsOn);

    return once(whole);
  };

  /**
   * Schedules a generator and its dependencies for execution.
   *
   * @param {string} specifier - Resolved generator specifier to schedule
   * @param {Map<string, GeneratorMetadata>} generators - Loaded generators
   * @param {Map<string, string | undefined>} inputOf - Each generator's
   * effective input generator (its dependency, unless another generator was
   * spliced in front of it via `dependent`)
   * @param {import('./utils/configuration/types').Configuration} configuration - Runtime options
   */
  const scheduleGenerator = (specifier, generators, inputOf, configuration) => {
    if (cache.has(specifier)) {
      return;
    }

    const generator = generators.get(specifier);
    const { name, generate, hasParallelProcessor, streamsInput } = generator;

    const dependsOn = inputOf.get(specifier);

    // Schedule dependency first
    if (dependsOn && !cache.has(dependsOn)) {
      scheduleGenerator(dependsOn, generators, inputOf, configuration);
    }

    generatorsLogger.debug(`Scheduling "${name}"`, {
      dependsOn: dependsOn || 'none',
      streaming: hasParallelProcessor,
    });

    // Schedule the generator
    cache.store(
      specifier,
      (async () => {
        const dependencyInput = await getDependencyInput(
          dependsOn,
          streamsInput,
          configuration.threads
        );

        generatorsLogger.debug(`Starting "${name}"`);

        // Create parallel worker for streaming generators
        const worker = hasParallelProcessor
          ? createParallelWorker(specifier, generator, pool, configuration)
          : Promise.resolve(null);

        // Returned rather than awaited, so this function doesn't hold on to the
        // input while the generator runs, and the generator can let it go
        return generate(dependencyInput, await worker, {
          incremental: await incremental.section(
            generator,
            configuration[name]
          ),
        });
      })().then(result => {
        // A streaming generator returns before it has produced anything, so
        // it isn't complete here
        if (!isAsyncIterable(result)) {
          generatorsLogger.debug(`Completed "${name}"`);
        }

        return result;
      })
    );
  };

  /**
   * Runs generators that are already loaded, and what they read from.
   *
   * @param {import('./utils/configuration/types').Configuration} configuration - Runtime options
   * @param {object} pipeline
   * @param {Map<string, GeneratorMetadata>} pipeline.generators - By resolved specifier
   * @param {string[]} pipeline.targets - The generators to collect
   * @param {Map<string, string | undefined>} pipeline.inputOf - Each generator's input generator
   * @param {import('./incremental/types').IncrementalStore} pipeline.store
   * @returns {Promise<unknown[] | undefined>} Results of the targets, or
   * `undefined` with `discardResults`, which lets each go as soon as it is
   * produced
   */
  const runPipeline = async (
    configuration,
    { generators, targets, inputOf, store }
  ) => {
    const { threads, discardResults } = configuration;

    cache = createCache();
    incremental = store;

    generatorsLogger.debug(`Starting pipeline`, {
      generators: targets.join(', '),
      threads,
    });

    // Compute consumer counts up front so dependencies can be evicted as soon
    // as their last consumer runs (must be ready before any generator starts).
    cache.populateConsumerCounts(targets, specifier => inputOf.get(specifier));

    // Create worker pool
    pool = createWorkerPool(threads);

    try {
      // Schedule all generators
      for (const specifier of targets) {
        scheduleGenerator(specifier, generators, inputOf, configuration);
      }

      // Start all reads in parallel (don't await sequentially). Reading through
      // the shared path lets the final read also trigger eviction.
      const read = discardResults ? cache.drain : cache.consume;
      const collected = await Promise.all(targets.map(read));

      await incremental.save();

      return discardResults ? undefined : collected;
    } finally {
      // A worker finishing while the pool closes makes it emit an `error`,
      // which would end the process in place of the generator's own failure
      pool.on('error', error => generatorsLogger.debug(error));

      await pool.destroy();
    }
  };

  /**
   * Runs all requested generators with their dependencies.
   *
   * @param {import('./utils/configuration/types').Configuration} configuration - Runtime options
   * @returns {ReturnType<typeof runPipeline>}
   */
  const runGenerators = async configuration => {
    // Resolve shorthand names and load the full dependency closure up front,
    // so scheduling is fully synchronous.
    const specifiers = configuration.target.map(resolveGeneratorSpecifier);
    const generators = await loadGenerators(specifiers);

    return runPipeline(configuration, {
      generators,

      // Work out who reads from whom once generators declaring a `dependent`
      // have been spliced in, and which generators the run finally collects.
      ...resolvePipeline(specifiers, generators),

      store: createIncrementalStore({
        enabled: configuration.experimentalIncremental,
      }),
    });
  };

  return { runGenerators, runPipeline };
};

export default createGenerator;
