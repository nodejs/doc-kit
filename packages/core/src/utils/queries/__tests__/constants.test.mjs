import { strictEqual, ok } from 'node:assert/strict';
import { describe, it } from 'node:test';

import { QUERIES } from '../constants.mjs';

describe('QUERIES', () => {
  describe('standardYamlFrontmatter', () => {
    it('matches standard YAML frontmatter at the beginning of the text', () => {
      const content = '---\nintroduced_in: v1.0.0\ntype: module\n---';
      ok(QUERIES.standardYamlFrontmatter.test(content));

      const match = QUERIES.standardYamlFrontmatter.exec(content);
      strictEqual(match[1], 'introduced_in: v1.0.0\ntype: module');
    });

    it('matches standard YAML frontmatter with Windows line endings (CRLF)', () => {
      const content = '---\r\nintroduced_in: v1.0.0\r\n---';
      ok(QUERIES.standardYamlFrontmatter.test(content));

      const match = QUERIES.standardYamlFrontmatter.exec(content);
      strictEqual(match[1], 'introduced_in: v1.0.0');
    });

    it('does not match horizontal rules or dashes not at the start of the string', () => {
      const content = '# Hello\n\n---\n\nSome text';
      strictEqual(QUERIES.standardYamlFrontmatter.test(content), false);
    });

    it('does not match unclosed frontmatter blocks', () => {
      const content = '---\nintroduced_in: v1.0.0\nSome text...';
      strictEqual(QUERIES.standardYamlFrontmatter.test(content), false);
    });
  });
});
