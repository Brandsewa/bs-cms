import { describe, expect, it } from 'vitest';
import { scopeCss, scopeSelector, splitSelectorList } from './site-canvas-styles';

describe('site canvas styles are scoped to the page-builder canvas', () => {
  it('maps page-level selectors onto the scope and prefixes the rest', () => {
    expect(scopeSelector(':root', '.s')).toBe('.s');
    expect(scopeSelector('body', '.s')).toBe('.s');
    expect(scopeSelector('html body .x', '.s')).toBe('.s body .x');
    expect(scopeSelector(':root:root', '.s')).toBe('.s');
    expect(scopeSelector('h1', '.s')).toBe('.s h1');
    expect(scopeSelector(' .bs-heading a ', '.s')).toBe('.s .bs-heading a');
    // 'header' starts with 'h' but is not a page-level selector.
    expect(scopeSelector('header', '.s')).toBe('.s header');
  });

  it('scopes rules inside @media and leaves nothing unscoped', () => {
    const out = scopeCss(
      ':root { --color-heading: #20301f; } h1, h2 { font-size: 2.25rem; } @media (max-width: 600px) { h1 { font-size: 1.8rem; } }',
      '.bs-site-scope'
    );
    expect(out).toContain('.bs-site-scope { --color-heading: #20301f; }');
    expect(out).toMatch(/\.bs-site-scope h1, \.bs-site-scope h2 \{ font-size: 2\.25rem; \}/);
    expect(out).toMatch(/@media \(max-width: 600px\) \{ \.bs-site-scope h1 \{ font-size: 1\.8rem; \} \}/);
    expect(out).not.toMatch(/(^|[}\n]\s*)h1\s*\{/);
  });

  it('splits selector lists only on top-level commas', () => {
    expect(splitSelectorList(':is(h1, h2) a, p')).toEqual([':is(h1, h2) a', ' p']);
    expect(splitSelectorList('[data-x="a,b"], .y')).toEqual(['[data-x="a,b"]', ' .y']);
  });
});
