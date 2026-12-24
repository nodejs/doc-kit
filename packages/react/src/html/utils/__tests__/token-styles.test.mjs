import { strictEqual } from 'node:assert';
import { describe, it } from 'node:test';

import { classTokenStyles } from '../token-styles.mjs';

describe('classTokenStyles', () => {
  it('gives each distinct token style one class and one rule', () => {
    const red = 'color:#f00;--shiki-dark:#a00';
    const blue = 'color:#00f;--shiki-dark:#00a';

    strictEqual(
      classTokenStyles(
        `<span style="${red}">a</span><span style="${blue}">b</span><span style="${red}">c</span>`
      ),
      `<style>.tk0{${red}}.tk1{${blue}}[data-theme=dark] span:is(.tk0,.tk1){color:var(--shiki-dark)!important;background-color:var(--shiki-dark-bg)!important;font-style:var(--shiki-dark-font-style)!important;font-weight:var(--shiki-dark-font-weight)!important;text-decoration:var(--shiki-dark-text-decoration)!important}</style><span class="tk0">a</span><span class="tk1">b</span><span class="tk0">c</span>`
    );
  });

  it('leaves a token with more attributes than a style', () => {
    const markup =
      '<span style="color:#f00;--shiki-dark:#a00" class="mine">a</span>';

    strictEqual(classTokenStyles(markup), markup);
  });

  it('leaves other markup as it is', () => {
    const markup = '<span style="color:red">a</span><p>b</p>';

    strictEqual(classTokenStyles(markup), markup);
  });
});
