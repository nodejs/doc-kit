import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { generateFileList } from '../generateFileList.mjs';

describe('generateFileList', () => {
  it('should transform test.js files with updated require paths', () => {
    const codeBlocks = [
      {
        name: 'test.js',
        content: "const addon = require('./build/Release/addon');",
      },
    ];

    const result = generateFileList(codeBlocks);
    const testFile = result.find(file => file.name === 'test.js');

    assert.ok(testFile.content.includes("'use strict';"));
    // The generated file runs inside nodejs/node's `test/addons` tree, where
    // the helper is only reachable via this relative path.
    assert.ok(testFile.content.includes("require('../../common')"));
    assert.ok(testFile.content.includes('`./build/${common.buildType}/addon`'));
    assert.ok(!testFile.content.includes("'./build/Release/addon'"));
  });

  it('should preserve original code indentation in test.js', () => {
    const originalCode =
      "const addon = require('./build/Release/addon');\n\nfunction test() {\n  if (true) {\n    return 42;\n  }\n}";
    const result = generateFileList([
      { name: 'test.js', content: originalCode },
    ]);
    const testFile = result.find(file => file.name === 'test.js');

    assert.ok(testFile.content.includes('  if (true) {\n    return 42;\n  }'));
  });

  it('should preserve other files unchanged', () => {
    const codeBlocks = [{ name: 'addon.cc', content: '#include <node.h>' }];

    const result = generateFileList(codeBlocks);

    assert.equal(
      result.find(file => file.name === 'addon.cc').content,
      '#include <node.h>'
    );
  });

  it('should add binding.gyp file', () => {
    const codeBlocks = [{ name: 'addon.cc', content: 'code' }];

    const result = generateFileList(codeBlocks);
    const bindingFile = result.find(file => file.name === 'binding.gyp');

    assert.ok(bindingFile);
    const config = JSON.parse(bindingFile.content);
    assert.equal(config.targets[0].target_name, 'addon');
    assert.ok(config.targets[0].sources.includes('addon.cc'));
  });

  it('should handle empty input', () => {
    const result = generateFileList([]);

    assert.equal(result.length, 1);
    assert.equal(result[0].name, 'binding.gyp');
  });
});
