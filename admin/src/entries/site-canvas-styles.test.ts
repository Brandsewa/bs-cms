import { describe, expect, it } from 'vitest';
import { scopeCss, scopeSelector, splitSelectorList } from './site-canvas-styles';

describe('site canvas styles are scoped to the page-builder canvas', () => {
  it('maps page-level selectors onto the scope and prefixes the rest', () => {
    expect(scopeSelector(':root', '.s')).toBe(':where(.s)');
    expect(scopeSelector('body', '.s')).toBe(':where(.s)');
    expect(scopeSelector('html body .x', '.s')).toBe(':where(.s) body .x');
    expect(scopeSelector(':root:root', '.s')).toBe(':where(.s)');
    expect(scopeSelector('h1', '.s')).toBe(':where(.s) h1');
    expect(scopeSelector(' .bs-heading a ', '.s')).toBe(':where(.s) .bs-heading a');
    // 'header' starts with 'h' but is not a page-level selector.
    expect(scopeSelector('header', '.s')).toBe(':where(.s) header');
  });

  it('scopes rules inside @media, adding no specificity', () => {
    const out = scopeCss(
      ':root { --color-heading: #20301f; } h1, a { color: red; } @media (max-width: 600px) { h1 { font-size: 1.8rem; } }',
      '.bs-site-scope'
    );
    expect(out).toContain(':where(.bs-site-scope) { --color-heading: #20301f; }');
    expect(out).toContain(':where(.bs-site-scope) h1, :where(.bs-site-scope) a { color: red; }');
    expect(out).toMatch(/@media \(max-width: 600px\) \{ :where\(\.bs-site-scope\) h1/);
    // Every occurrence of the scope must be inside :where(), never a bare class (which outranks block styles).
    expect(out.split('.bs-site-scope').length).toBe(out.split(':where(.bs-site-scope)').length);
  });

  it('splits selector lists only on top-level commas', () => {
    expect(splitSelectorList(':is(h1, h2) a, p')).toEqual([':is(h1, h2) a', ' p']);
    expect(splitSelectorList('[data-x="a,b"], .y')).toEqual(['[data-x="a,b"]', ' .y']);
  });
});
