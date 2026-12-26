import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { findTypeEnd, isType, normalizeType } from '../scan.mjs';

const holdsType = (source, start = 0) =>
  isType(source, { start, end: findTypeEnd(source, start) });

describe('findTypeEnd', () => {
  it('skips nested braces', () => {
    assert.equal(findTypeEnd('{a: {b: c}} d', 0), 11);
  });

  it('is `Infinity` when nothing closes the type', () => {
    assert.equal(findTypeEnd('{a: {b}', 0), Infinity);
  });
});

describe('isType', () => {
  it('is true for what starts like a type', () => {
    for (const source of ['{string}', '{ -1 }', '{\n[a]}', '{é}', "{'a'}"]) {
      assert.ok(holdsType(source), source);
    }
  });

  it('looks past the markers of a block quote', () => {
    assert.ok(holdsType('{\n> string}'));
  });

  it('is false for prose, `{}`, escapes, and template literals', () => {
    for (const source of ['{}', '{!a}', '{), and}', '{']) {
      assert.ok(!holdsType(source), source);
    }

    assert.ok(!holdsType('\\{a}', 1));
    assert.ok(holdsType('\\\\{a}', 2));
    assert.ok(!holdsType('${a}', 1));
  });
});

describe('normalizeType', () => {
  it('puts a type on one line, unescaped, with spaced separators', () => {
    assert.equal(
      normalizeType(' string\\[]|\n  > Buffer '),
      'string[] | Buffer'
    );
  });

  it('leaves `||` alone', () => {
    assert.equal(normalizeType("a || '/'"), "a || '/'");
  });
});
