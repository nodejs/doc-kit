import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, mock, beforeEach } from 'node:test';
import { pathToFileURL } from 'node:url';

import * as v from 'valibot';

import logger from '../../../logger/index.mjs';

// Mock dependencies
const mockParseChangelog = mock.fn(async changelog => [changelog]);
const mockParseIndex = mock.fn(async index => [index]);
const mockConfigSearch = mock.fn(async () => null);
const mockConfigLoad = mock.fn(async () => null);
const mockCosmiconfig = mock.fn(() => ({
  search: mockConfigSearch,
  load: mockConfigLoad,
}));

const createMockConfig = (overrides = {}) => ({
  global: {},
  ...overrides,
});

// Synthetic generators keyed by specifier; the identity resolver below means
// shorthand names and specifiers are the same thing in these tests.
const mockGenerators = {
  json: {
    name: 'json',
    configuration: v.object({ format: v.optional(v.string(), 'json') }),
    markdown: { remarkPlugins: ['file:///syntax.mjs', '...'] },
  },
  html: {
    name: 'html',
    configuration: v.object({ format: v.optional(v.string(), 'html') }),
  },
  markdown: { name: 'markdown' },
  web: {
    name: 'web',
    configuration: ({ target = [] }) =>
      v.object({
        showSearchBox: v.optional(v.boolean(), target.includes('orama-db')),
      }),
    markdown: {
      remarkPlugins: ['...'],
      rehypePlugins: ['...'],
      recmaPlugins: ['...'],
    },
  },
};

// Mock modules
mock.module('../../../generators/loader.mjs', {
  exports: {
    resolveGeneratorSpecifier: specifier => specifier,
    loadGenerator: async specifier => mockGenerators[specifier],
    getGeneratorModule: () => undefined,
    // Defaults are computed from the loaded generators; returning the full
    // set regardless of targets keeps the assertions below simple.
    loadGenerators: async () => new Map(Object.entries(mockGenerators)),
  },
});
mock.module('../../../parsers/markdown.mjs', {
  exports: {
    parseChangelog: mockParseChangelog,
    parseIndex: mockParseIndex,
  },
});

mock.module('cosmiconfig', {
  exports: { cosmiconfig: mockCosmiconfig },
});

const {
  assertRunnableOptions,
  loadConfigFile,
  createConfigFromCLIOptions,
  createRunConfiguration,
  setConfig,
  default: getConfig,
} = await import('../index.mjs');

// Helper to reset all mocks
const resetAllMocks = () => {
  for (const m of [
    mockParseChangelog,
    mockParseIndex,
    mockConfigSearch,
    mockConfigLoad,
  ]) {
    m.mock.resetCalls();
  }
};

// Helper to count specific function calls
const countCallsMatching = (mockFn, predicate) =>
  mockFn.mock.calls.filter(call => predicate(call.arguments)).length;

describe('config.mjs', () => {
  beforeEach(resetAllMocks);

  describe('loadConfigFile', () => {
    it('should load config from file path', async t => {
      const mockConfig = { custom: 'config' };
      mockConfigLoad.mock.mockImplementationOnce(async filePath => ({
        config: mockConfig,
        filepath: filePath,
      }));

      const result = await loadConfigFile('path/to/config.mjs');

      assert.deepStrictEqual(result, mockConfig);
      t.assert.callCount(mockConfigLoad, 1);
      t.assert.nthCalledWith(mockConfigLoad, 1, 'path/to/config.mjs');
      t.assert.callCount(mockConfigSearch, 0);
    });

    it('should merge extends presets underneath the config file', async () => {
      const dir = mkdtempSync(join(tmpdir(), 'doc-kit-config-'));

      writeFileSync(
        join(dir, 'base.mjs'),
        'export default { global: { project: "Base", ref: "base" }, html: { a: 1 } };'
      );
      writeFileSync(
        join(dir, 'other.mjs'),
        'export default { global: { project: "Other" }, html: { b: 2 } };'
      );

      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: {
          extends: ['./base.mjs', './other.mjs'],
          global: { ref: 'own' },
        },
        filepath: join(dir, 'doc-kit.config.mjs'),
      }));

      const result = await loadConfigFile('any');

      // Later presets win over earlier ones; the file itself wins over all
      assert.deepStrictEqual(result, {
        global: { project: 'Other', ref: 'own' },
        html: { a: 1, b: 2 },
      });
    });

    it('should resolve extends package specifiers from the config file', async () => {
      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: { extends: '@node-core/doc-kit/config' },
        filepath: join(import.meta.dirname, 'doc-kit.config.mjs'),
      }));

      const result = await loadConfigFile('any');

      assert.strictEqual(result.global.project, 'Node.js');
      assert.strictEqual(result.global.repository, 'nodejs/node');
    });

    it('should resolve Markdown plugins from the file declaring them', async () => {
      const dir = mkdtempSync(join(tmpdir(), 'doc-kit-config-'));

      writeFileSync(
        join(dir, 'preset.mjs'),
        'export default { "jsx-ast": { markdown: { rehypePlugins: ["./rehype.mjs"] } } };'
      );

      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: {
          extends: '../preset.mjs',
          global: {
            markdown: { remarkPlugins: [['../remark.mjs', { a: 1 }]] },
          },
        },
        filepath: join(dir, 'config', 'doc-kit.config.mjs'),
      }));

      const result = await loadConfigFile('any');

      assert.deepStrictEqual(result.global.markdown.remarkPlugins, [
        [pathToFileURL(join(dir, 'remark.mjs')).href, { a: 1 }],
      ]);
      // A preset's plugins resolve from the preset
      assert.deepStrictEqual(result['jsx-ast'].markdown.rehypePlugins, [
        pathToFileURL(join(dir, 'rehype.mjs')).href,
      ]);
    });

    it('should reject a Markdown parser that is not a module specifier', async () => {
      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: { global: { markdown: { parser: () => {} } } },
        filepath: '/doc-kit.config.mjs',
      }));

      await assert.rejects(loadConfigFile('any'), {
        name: 'InputError',
        message:
          /^Invalid configuration in \/doc-kit\.config\.mjs:\n.*module specifier.*\n.*global\.markdown\.parser$/,
      });
    });

    it('should reject Markdown plugins that are not module specifiers', async () => {
      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: { global: { markdown: { rehypePlugins: [() => {}] } } },
        filepath: '/doc-kit.config.mjs',
      }));

      await assert.rejects(loadConfigFile('any'), {
        name: 'InputError',
        message:
          /^Invalid configuration in \/doc-kit\.config\.mjs:\n.*module specifier.*\n.*global\.markdown\.rehypePlugins\.0$/,
      });
    });
  });

  describe('createConfigFromCLIOptions', () => {
    it('should convert CLI options to config structure', () => {
      const options = {
        input: 'src/',
        ignore: ['test/'],
        output: 'dist/',
        minify: false,
        gitRef: 'v20.0.0',
        version: '20.0.0',
        changelog: 'https://example.com/CHANGELOG.md',
        index: 'https://example.com/index.md',
        typeMap: { String: 'string' },
        target: 'json',
        threads: 4,
        chunkSize: 5,
        experimentalIncremental: true,
      };

      const config = createConfigFromCLIOptions(options);

      assert.deepStrictEqual(config, {
        global: {
          input: 'src/',
          ignore: ['test/'],
          output: 'dist/',
          minify: false,
          ref: 'v20.0.0',
          version: '20.0.0',
          changelog: 'https://example.com/CHANGELOG.md',
          index: 'https://example.com/index.md',
        },
        metadata: { typeMap: { String: 'string' } },
        target: 'json',
        threads: 4,
        chunkSize: 5,
        experimentalIncremental: true,
      });
    });

    it('should handle empty options', () => {
      const config = createConfigFromCLIOptions({});

      assert.ok(config.global);
      assert.ok(config.metadata);
      assert.strictEqual(config.global.input, undefined);
      assert.strictEqual(config.threads, undefined);
    });
  });

  describe('assertRunnableOptions', () => {
    it('should throw when target is missing', () => {
      assert.throws(
        () => assertRunnableOptions({ global: { input: 'src/' } }),
        /Both a `target` and an `input` must be provided/
      );
    });

    it('should throw when input is missing', () => {
      assert.throws(
        () => assertRunnableOptions({ target: ['json'], global: {} }),
        /Both a `target` and an `input` must be provided/
      );
    });

    it('should not throw when both target and input are provided', () => {
      assert.doesNotThrow(() =>
        assertRunnableOptions({ target: ['json'], global: { input: 'src/' } })
      );
    });
  });

  describe('createRunConfiguration', () => {
    it('should let defined CLI options override the config file', async () => {
      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: createMockConfig({
          global: {
            input: 'custom-src/',
            output: 'config-dist/',
            version: '18.0.0',
          },
          target: ['html'],
          threads: 1,
        }),
        filepath: 'config.mjs',
      }));

      const config = await createRunConfiguration({
        configFile: 'config.mjs',
        output: 'custom-dist/',
        version: '20.0.0',
        target: ['html', 'orama-db'],
        threads: 2,
      });

      assert.deepStrictEqual(config.global.input, ['custom-src/']);
      assert.strictEqual(config.global.output, 'custom-dist/');
      assert.strictEqual(config.global.version.version, '20.0.0');
      assert.deepStrictEqual(config.target, ['html', 'orama-db']);
      assert.strictEqual(config.threads, 2);
      assert.strictEqual(config.web.showSearchBox, true);
    });

    it('should keep the prerelease tag of the version', async () => {
      const config = await createRunConfiguration({
        version: 'v27.0.0-alpha.0.3.0',
      });

      assert.strictEqual(config.global.version.version, '27.0.0-alpha.0.3.0');
      assert.strictEqual(config.global.version.major, 27);
    });

    it('should transform string values only once', async () => {
      const changelogUrl = 'https://example.com/changelog.md';
      const indexUrl = 'https://example.com/index.md';

      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: createMockConfig({
          global: {
            version: '20.0.0',
            changelog: changelogUrl,
            index: indexUrl,
          },
        }),
        filepath: 'config.mjs',
      }));

      resetAllMocks();
      await createRunConfiguration({ configFile: 'config.mjs' });

      assert.strictEqual(
        countCallsMatching(mockParseChangelog, ([arg]) => arg === changelogUrl),
        1
      );
      assert.strictEqual(
        countCallsMatching(mockParseIndex, ([arg]) => arg === indexUrl),
        1
      );
    });

    it('should enforce minimum constraints', async () => {
      const config = await createRunConfiguration({
        threads: -5,
        chunkSize: 0,
      });

      assert.strictEqual(config.threads, 1);
      assert.strictEqual(config.chunkSize, 1);
    });

    it('should read threads and chunkSize given as text', async () => {
      const config = await createRunConfiguration({
        threads: '4',
        chunkSize: '25',
      });

      assert.strictEqual(config.threads, 4);
      assert.strictEqual(config.chunkSize, 25);
    });

    for (const value of ['abc', '2.5', NaN]) {
      it(`should reject ${value} as threads or chunkSize`, async () => {
        await assert.rejects(
          createRunConfiguration({ threads: value }),
          /Expected a whole number.*\n.*at threads/
        );
        await assert.rejects(
          createRunConfiguration({ chunkSize: value }),
          /Expected a whole number.*\n.*at chunkSize/
        );
      });
    }

    it('should take a single input or ignore pattern', async () => {
      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: createMockConfig({
          global: { input: 'docs/*.md', ignore: 'docs/skip.md' },
        }),
        filepath: 'config.mjs',
      }));

      const config = await createRunConfiguration({ configFile: 'config.mjs' });

      assert.deepStrictEqual(config.global.input, ['docs/*.md']);
      assert.deepStrictEqual(config.global.ignore, ['docs/skip.md']);
      assert.deepStrictEqual(config.json.input, ['docs/*.md']);
    });

    it('should work without config file', async t => {
      const config = await createRunConfiguration({
        version: '20.0.0',
        threads: 4,
      });

      assert.ok(config);
      assert.strictEqual(config.threads, 4);
      t.assert.callCount(mockConfigLoad, 0);
      t.assert.callCount(mockConfigSearch, 1);
    });

    it('should default to project-neutral values', async () => {
      const config = await createRunConfiguration({});

      // No repository, site, or release history is assumed; presets such as
      // @node-core/doc-kit/config opt back into the Node.js values
      assert.strictEqual(config.global.repository, undefined);
      assert.strictEqual(config.global.baseURL, undefined);
      assert.deepStrictEqual(config.global.changelog, []);
      assert.strictEqual(typeof config.global.project, 'string');
    });

    it('should handle generator-specific overrides', async () => {
      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: createMockConfig({
          global: { version: '20.0.0' },
          json: { minify: false, version: '18.0.0' },
        }),
        filepath: 'config.mjs',
      }));

      const config = await createRunConfiguration({
        configFile: 'config.mjs',
      });

      assert.ok(config.json);
      assert.ok(config.html);
      assert.ok(config.markdown);
    });

    /**
     * Creates a run configuration from a configuration file's contents.
     *
     * @param {object} contents - The configuration file's contents
     */
    const configureWith = contents => {
      mockConfigLoad.mock.mockImplementationOnce(async () => ({
        config: createMockConfig(contents),
        filepath: '/doc-kit.config.mjs',
      }));

      return createRunConfiguration({ configFile: '/doc-kit.config.mjs' });
    };

    const url = name => pathToFileURL(`/plugins/${name}.mjs`).href;

    it('should give each generator the Markdown plugins its pipeline takes', async () => {
      const config = await configureWith({
        global: {
          markdown: {
            remarkPlugins: ['/plugins/math.mjs'],
            rehypePlugins: ['/plugins/katex.mjs'],
          },
        },
        web: { markdown: { remarkPlugins: ['/plugins/web.mjs'] } },
      });

      assert.deepStrictEqual(config.json.markdown, {
        remarkPlugins: [url('math')],
      });
      // The global remark plugins ran when `ast` parsed what `web` renders
      assert.deepStrictEqual(config.web.markdown, {
        remarkPlugins: [url('web')],
        rehypePlugins: [url('katex')],
        recmaPlugins: [],
      });
      assert.strictEqual(config.html.markdown, undefined);
    });

    it('should report every wrong value of a file at once', async () => {
      await assert.rejects(
        configureWith({
          target: [5],
          global: {
            input: [1],
            version: 'abc',
            baseURL: new URL('https://a.b'),
          },
        }),
        ({ name, message }) => {
          assert.equal(name, 'InputError');
          assert.deepEqual(
            Array.from(message.matchAll(/→ at (.+)/g), ([, path]) => path),
            ['target.0', 'global.version', 'global.baseURL', 'global.input.0']
          );

          return true;
        }
      );
    });

    it('should validate the section of each generator', async () => {
      await assert.rejects(
        configureWith({ json: { format: 5 }, html: { minify: 'yes' } }),
        /at json\.format\n[^]*at html\.minify$/
      );
    });

    it('should reject unknown Markdown options', async () => {
      await assert.rejects(
        configureWith({ global: { markdown: { remarkPlugin: [] } } }),
        /Unknown option\n.*at global\.markdown\.remarkPlugin$/
      );
    });

    it('should reject an array as a section', async () => {
      await assert.rejects(
        configureWith({ html: [] }),
        /Expected Object but received Array\n.*at html$/
      );
    });

    it('should keep the options a generator does not declare', async () => {
      const config = await configureWith({
        global: { output: 'out' },
        json: { output: null, custom: 1 },
      });

      assert.equal(config.json.format, 'json');
      assert.equal(config.json.output, null);
      assert.equal(config.json.custom, 1);
      assert.equal(config.html.output, 'out');
    });

    it('should ignore the Markdown plugins a generator does not take', async t => {
      const warn = t.mock.method(logger, 'warn', () => {});

      const config = await configureWith({
        json: { markdown: { rehypePlugins: ['/plugins/rehype.mjs'] } },
        html: { markdown: { remarkPlugins: ['/plugins/remark.mjs'] } },
      });

      assert.deepStrictEqual(config.json.markdown, { remarkPlugins: [] });
      assert.strictEqual(config.html.markdown, undefined);
      assert.deepStrictEqual(
        warn.mock.calls.map(({ arguments: [message] }) => message),
        [
          'Ignoring `json.markdown.rehypePlugins`: `json` does not take them.',
          'Ignoring `html.markdown.remarkPlugins`: `html` does not take them.',
        ]
      );
    });
  });

  describe('setConfig and getConfig', () => {
    it('should persist config across calls', async () => {
      const config = await setConfig({ version: '20.0.0', threads: 2 });
      const retrieved = getConfig();

      assert.strictEqual(config, retrieved);
      assert.ok(config.global);
    });
  });

  describe('transformation optimization', () => {
    const testCases = [
      {
        name: 'changelog parsing',
        value: 'https://example.com/CHANGELOG.md',
        mockFn: mockParseChangelog,
        configKey: 'changelog',
      },
      {
        name: 'index parsing',
        value: 'https://example.com/index.md',
        mockFn: mockParseIndex,
        configKey: 'index',
      },
    ];

    for (const { name, value, mockFn, configKey } of testCases) {
      it(`should transform ${name} only for strings`, async () => {
        mockConfigLoad.mock.mockImplementationOnce(async () => ({
          config: createMockConfig({ global: { [configKey]: value } }),
          filepath: 'config.mjs',
        }));

        resetAllMocks();
        await createRunConfiguration({ configFile: 'config.mjs' });

        assert.ok(countCallsMatching(mockFn, ([arg]) => arg === value) >= 1);
      });
    }
  });
});
