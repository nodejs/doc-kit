import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, mock, beforeEach } from 'node:test';

import { loadManifest, manifestPath } from '../incremental/manifest.mjs';
import { DISABLED_SECTION } from '../incremental/section.mjs';

// Tracks how many times each synthetic generator actually executed so we can
// assert that a shared dependency runs exactly once even after its result is
// evicted from the cache once its last consumer has read it.
const runs = {};

const record = name => {
  runs[name] = (runs[name] ?? 0) + 1;
};

// Yields a single chunk as an async generator (mirrors streaming generators)
const streamOf = chunk =>
  (async function* () {
    yield chunk;
  })();

// Opened by `stream-reader` once it has read `gated-source`'s first chunk
const gate = Promise.withResolvers();

// Synthetic generators keyed by specifier (any string works as a specifier)
const syntheticGenerators = {
  // Root streaming generator (no dependency)
  ast: {
    name: 'ast',
    hasParallelProcessor: true,
    generate: async () => {
      record('ast');
      return streamOf([{ ast: true }]);
    },
  },
  // Streaming generator shared by multiple consumers
  metadata: {
    name: 'metadata',
    dependsOn: 'ast',
    hasParallelProcessor: true,
    generate: async input => {
      record('metadata');
      return streamOf([{ meta: input.length }]);
    },
  },
  // Two non-streaming consumers of the shared `metadata` result
  'gen-a': {
    name: 'gen-a',
    dependsOn: 'metadata',
    generate: async input => {
      record('gen-a');
      return { a: input };
    },
  },
  'gen-b': {
    name: 'gen-b',
    dependsOn: 'metadata',
    generate: async input => {
      record('gen-b');
      return { b: input };
    },
  },
  // A target that is itself depended upon by another target
  'gen-c': {
    name: 'gen-c',
    dependsOn: 'metadata',
    hasParallelProcessor: true,
    generate: async () => {
      record('gen-c');
      return streamOf([{ c: true }]);
    },
  },
  'gen-c-all': {
    name: 'gen-c-all',
    dependsOn: 'gen-c',
    generate: async input => {
      record('gen-c-all');
      return { all: input };
    },
  },
  // A generator delivered through another pipeline: it reads `metadata` and
  // declares `gen-d-all` as its dependent, so `gen-d` reads from it instead.
  'gen-splice': {
    name: 'gen-splice',
    dependsOn: 'metadata',
    dependent: 'gen-d-all',
    generate: async input => {
      record('gen-splice');
      return [...input, { spliced: true }];
    },
  },
  'gen-d': {
    name: 'gen-d',
    dependsOn: 'metadata',
    generate: async input => {
      record('gen-d');
      return { d: input };
    },
  },
  'gen-d-all': {
    name: 'gen-d-all',
    dependsOn: 'gen-d',
    generate: async input => {
      record('gen-d-all');
      return { all: input };
    },
  },
  // A source that only yields its second chunk once its streaming reader has
  // read the first
  'gated-source': {
    name: 'gated-source',
    hasParallelProcessor: true,
    generate: async () =>
      (async function* () {
        yield [1];
        await gate.promise;
        yield [2];
      })(),
  },
  'stream-reader': {
    name: 'stream-reader',
    dependsOn: 'gated-source',
    streamsInput: true,
    async *generate(input) {
      for await (const chunk of input) {
        gate.resolve();

        yield [{ streamed: chunk }];
      }
    },
  },
  // A source that fails before yielding anything, read as a stream
  'failing-source': {
    name: 'failing-source',
    hasParallelProcessor: true,
    generate: async () => {
      throw new Error('source failed');
    },
  },
  'failing-reader': {
    name: 'failing-reader',
    dependsOn: 'failing-source',
    streamsInput: true,
    async *generate(input) {
      yield* input;
    },
  },
  // A source of two chunks, and a reader that tells which it got
  'two-chunks': {
    name: 'two-chunks',
    hasParallelProcessor: true,
    generate: async () =>
      (async function* () {
        yield [1];
        yield [2];
      })(),
  },
  'shape-reader': {
    name: 'shape-reader',
    dependsOn: 'two-chunks',
    streamsInput: true,
    generate: async input => {
      const chunks = await Array.fromAsync(input);

      return { chunks };
    },
  },
  'gen-record': {
    name: 'gen-record',
    dependsOn: 'metadata',
    generate: async (input, worker, { incremental }) => {
      record('gen-record');
      incremental.record('recorded', 'recorded.txt');
      return { disabled: incremental === DISABLED_SECTION };
    },
  },
  'gen-fail': {
    name: 'gen-fail',
    dependsOn: 'metadata',
    generate: async () => {
      record('gen-fail');
      throw new Error('boom');
    },
  },
};

mock.module('../generators/loader.mjs', {
  exports: {
    resolveGeneratorSpecifier: specifier => specifier,
    loadGenerator: async specifier => syntheticGenerators[specifier],
    loadGenerators: async targets => {
      const generators = new Map();
      const queue = [...targets];

      while (queue.length > 0) {
        const specifier = queue.shift();

        if (generators.has(specifier)) {
          continue;
        }

        const generator = syntheticGenerators[specifier];
        generators.set(specifier, generator);

        for (const related of [generator.dependsOn, generator.dependent]) {
          if (related) {
            queue.push(related);
          }
        }
      }

      return generators;
    },
  },
});

// How many worker pools were created, and how many of them were destroyed
const pools = { created: 0, destroyed: 0, listened: [] };

mock.module('../threading/index.mjs', {
  exports: {
    default: () => {
      pools.created++;

      return {
        run: async () => undefined,
        on: event => pools.listened.push(event),
        destroy: async () => {
          assert.deepEqual(pools.listened.splice(0), ['error']);
          pools.destroyed++;
        },
      };
    },
  },
});

mock.module('../threading/parallel.mjs', {
  exports: {
    default: () => ({
      async *stream() {
        // Unused: the mocked generators return their own async generators
      },
    }),
  },
});

// The Markdown pipelines loaded, with the generators that had run by then
const loadedPipelines = [];

mock.module('../utils/markdown/plugins.mjs', {
  exports: {
    loadMarkdownPlugins: async ({ name }, markdown) => {
      loadedPipelines.push({ name, markdown, ran: Object.keys(runs) });
    },
  },
});

const createGenerator = (await import('../generators.mjs')).default;

describe('createGenerator orchestration', () => {
  beforeEach(() => {
    for (const key of Object.keys(runs)) {
      delete runs[key];
    }
  });

  it('destroys the worker pool when the run succeeds', async () => {
    const { runGenerators } = createGenerator();
    const before = { ...pools };

    await runGenerators({ target: ['gen-a'], threads: 1 });

    assert.equal(pools.created, before.created + 1);
    assert.equal(pools.destroyed, before.destroyed + 1);
  });

  it('destroys the worker pool when a generator fails', async () => {
    const { runGenerators } = createGenerator();
    const before = { ...pools };

    await assert.rejects(
      runGenerators({ target: ['failing-reader'], threads: 2 }),
      /source failed/
    );

    assert.equal(pools.created, before.created + 1);
    assert.equal(pools.destroyed, before.destroyed + 1);
  });

  it('starts each run afresh, also after one that failed', async () => {
    const { runGenerators } = createGenerator();

    await assert.rejects(
      runGenerators({ target: ['failing-reader'], threads: 2 }),
      /source failed/
    );

    await runGenerators({ target: ['gen-a'], threads: 1 });
    await runGenerators({ target: ['gen-a'], threads: 1 });

    assert.equal(runs['gen-a'], 2);
  });

  it('runs a shared dependency exactly once and returns correct results', async () => {
    const { runGenerators } = createGenerator();

    const results = await runGenerators({
      target: ['gen-a', 'gen-b'],
      threads: 1,
    });

    // ast -> metadata are shared and must each execute a single time
    assert.equal(runs.ast, 1);
    assert.equal(runs.metadata, 1);
    assert.equal(runs['gen-a'], 1);
    assert.equal(runs['gen-b'], 1);

    // metadata collected one entry whose `meta` is the ast array length (1)
    assert.deepStrictEqual(results, [
      { a: [{ meta: 1 }] },
      { b: [{ meta: 1 }] },
    ]);
  });

  it('does not re-run a target that is also another target dependency', async () => {
    const { runGenerators } = createGenerator();

    const results = await runGenerators({
      target: ['gen-c', 'gen-c-all'],
      threads: 1,
    });

    // gen-c is both a requested target and a dependency of gen-c-all; eviction
    // must not cause it to be scheduled (and run) twice.
    assert.equal(runs['gen-c'], 1);
    assert.equal(runs['gen-c-all'], 1);

    assert.deepStrictEqual(results, [[{ c: true }], { all: [{ c: true }] }]);
  });

  it('delivers a generator through its dependent', async () => {
    const { runGenerators } = createGenerator();

    const results = await runGenerators({
      target: ['gen-splice'],
      threads: 1,
    });

    // Requesting only `gen-splice` runs its dependent's whole pipeline, with
    // `gen-d` reading the spliced output instead of `metadata` directly.
    assert.equal(runs.metadata, 1);
    assert.equal(runs['gen-splice'], 1);
    assert.equal(runs['gen-d'], 1);
    assert.equal(runs['gen-d-all'], 1);

    assert.deepStrictEqual(results, [
      { all: { d: [{ meta: 1 }, { spliced: true }] } },
    ]);
  });

  it('loads the Markdown pipeline of each generator as it starts', async () => {
    const { runGenerators } = createGenerator();
    const markdown = { remarkPlugins: ['file:///plugin.mjs'] };

    loadedPipelines.length = 0;

    await runGenerators({
      target: ['gen-a'],
      threads: 1,
      'gen-a': { markdown },
    });

    assert.deepStrictEqual(loadedPipelines, [
      { name: 'ast', markdown: undefined, ran: [] },
      { name: 'metadata', markdown: undefined, ran: ['ast'] },
      { name: 'gen-a', markdown, ran: ['ast', 'metadata'] },
    ]);
  });

  it(
    'streams a dependency to a generator that streams its input',
    // The source waits for its first chunk to be read, so a reader that only
    // got its input once the source completed would never get it
    { timeout: 10_000 },
    async () => {
      const { runGenerators } = createGenerator();

      const results = await runGenerators({
        target: ['stream-reader'],
        threads: 2,
      });

      assert.deepStrictEqual(results, [[{ streamed: [1] }, { streamed: [2] }]]);
    }
  );

  it('rejects with the failure of a dependency read as a stream, with or without results', async () => {
    const unhandled = [];
    const onUnhandled = error => unhandled.push(error);

    process.on('unhandledRejection', onUnhandled);

    try {
      for (const discardResults of [false, true]) {
        await assert.rejects(
          createGenerator().runGenerators({
            target: ['failing-reader'],
            threads: 2,
            discardResults,
          }),
          /source failed/
        );
      }

      // A rejection left unhandled is reported once the microtasks have run
      await new Promise(resolve => setImmediate(resolve));
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }

    assert.deepStrictEqual(unhandled, []);
  });

  it('gives a generator that streams its input the whole input as one chunk with one thread', async () => {
    const one = await createGenerator().runGenerators({
      target: ['shape-reader'],
      threads: 1,
    });
    const two = await createGenerator().runGenerators({
      target: ['shape-reader'],
      threads: 2,
    });

    assert.deepStrictEqual(one, [{ chunks: [[1, 2]] }]);
    assert.deepStrictEqual(two, [{ chunks: [[1], [2]] }]);
  });

  it('returns no results with discardResults', async () => {
    const results = await createGenerator().runGenerators({
      target: ['gen-c', 'gen-c-all'],
      threads: 1,
      discardResults: true,
    });

    assert.equal(results, undefined);
  });

  describe('incremental building', () => {
    const createOutput = async context => {
      const output = await mkdtemp(join(tmpdir(), 'doc-kit-orchestrator-'));
      context.after(() => rm(output, { recursive: true, force: true }));

      return output;
    };

    it('gives each generator its section and saves the manifest after every target finishes', async context => {
      const output = await createOutput(context);
      const { runGenerators } = createGenerator();

      const results = await runGenerators({
        target: ['gen-record'],
        threads: 1,
        experimentalIncremental: true,
        'gen-record': { output },
      });

      assert.deepStrictEqual(results, [{ disabled: false }]);

      const manifest = await loadManifest(output);
      assert.deepStrictEqual(manifest['gen-record'], {
        recorded: { 'recorded.txt': '' },
      });
    });

    it('writes no manifest when a generator fails', async context => {
      const output = await createOutput(context);
      const { runGenerators } = createGenerator();

      await assert.rejects(
        runGenerators({
          target: ['gen-record', 'gen-fail'],
          threads: 1,
          experimentalIncremental: true,
          'gen-record': { output },
          'gen-fail': { output },
        }),
        /boom/
      );

      assert.equal(existsSync(manifestPath(output)), false);
    });

    it('gives disabled sections and writes nothing without the flag', async context => {
      const output = await createOutput(context);
      const { runGenerators } = createGenerator();

      const results = await runGenerators({
        target: ['gen-record'],
        threads: 1,
        'gen-record': { output },
      });

      assert.deepStrictEqual(results, [{ disabled: true }]);
      assert.equal(existsSync(manifestPath(output)), false);
    });
  });
});
