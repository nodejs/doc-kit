import { deepStrictEqual } from 'node:assert';
import { describe, it } from 'node:test';

import { parseMetadataComment } from '../yaml.mjs';

const parse = parseMetadataComment;

describe('parseMetadataComment', () => {
  describe('YAML blocks', () => {
    it('gives the properties of the block', () => {
      deepStrictEqual(
        parse('<!-- YAML\nadded: v1.0.0\nchanges:\n  - version: v2.0.0\n-->'),
        { added: 'v1.0.0', changes: [{ version: 'v2.0.0' }] }
      );
    });

    it('gives several versions as a list', () => {
      deepStrictEqual(parse('<!-- YAML\nadded: [v1.0.0, v1.1.0]\n-->'), {
        added: ['v1.0.0', 'v1.1.0'],
      });
    });

    it('gives nothing for a block that is empty or not a mapping', () => {
      deepStrictEqual(parse('<!-- YAML\n-->'), {});
      deepStrictEqual(parse('<!-- YAML\njust text\n-->'), {});
      deepStrictEqual(parse('<!-- YAML\n- a\n- b\n-->'), {});
    });
  });

  describe('directives', () => {
    it('gives the property of a directive, with or without spaces', () => {
      deepStrictEqual(parse('<!--introduced_in=v0.10.0-->'), {
        introduced_in: 'v0.10.0',
      });
      deepStrictEqual(parse('<!-- source_link=lib/fs.js -->'), {
        source_link: 'lib/fs.js',
      });
      deepStrictEqual(parse('<!--module=node:fs/promises-->'), {
        module: 'node:fs/promises',
      });
    });

    it('takes the value as text, whatever it holds', () => {
      deepStrictEqual(parse('<!-- llm_description=Note: this is x -->'), {
        llm_description: 'Note: this is x',
      });
      deepStrictEqual(parse('<!-- llm_description=Use name=value pairs -->'), {
        llm_description: 'Use name=value pairs',
      });
      deepStrictEqual(parse('<!--name=123-->'), { name: '123' });
    });
  });

  describe('other comments', () => {
    it('keeps a plain comment as a tag', () => {
      deepStrictEqual(parse('<!-- legacy -->'), { tags: ['legacy'] });
      deepStrictEqual(parse('<!-- eslint-disable no-undef -->'), {
        tags: ['eslint-disable no-undef'],
      });
    });

    it('does not read a comment that looks like YAML as metadata', () => {
      deepStrictEqual(parse('<!-- TODO: fix -->'), { tags: ['TODO: fix'] });
      deepStrictEqual(parse('<!-- heading: x -->'), { tags: ['heading: x'] });
    });

    it('gives nothing for an empty comment', () => {
      deepStrictEqual(parse('<!-- -->'), {});
      deepStrictEqual(parse('<!---->'), {});
    });
  });
});
