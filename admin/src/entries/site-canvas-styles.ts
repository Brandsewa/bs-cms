import { useEffect } from 'react';

/**
 * Makes the page-builder canvas look like the live site (review P2-2): the site's global stylesheet
 * (/site-assets/tokens.css: fonts, colours, heading sizes) is loaded into the editor, scoped to the
 * canvas wrapper so it can't restyle the admin UI around it.
 */

export const SITE_SCOPE_CLASS = 'bs-site-scope';
const STYLE_ELEMENT_ID = 'bs-site-canvas-styles';

/**
 * Rewrite one selector so it only matches inside `scope`; page-level selectors map to the scope.
 * The scope is wrapped in `:where()` so it adds NO specificity: otherwise a site rule such as
 * `a { color }` would outrank `.bs-button--primary { color }` and button text would vanish.
 */
export function scopeSelector(selector: string, scope: string): string {
  const trimmed = selector.trim();
  const inScope = `:where(${scope})`;
  const pageLevel = trimmed.match(/^(:root|html|body)((?::root)*)(?=$|[\s.:#[>+~])/);
  if (pageLevel) return inScope + trimmed.slice(pageLevel[0].length);
  return `${inScope} ${trimmed}`;
}

/** Split a selector list on top-level commas only (keeps `:is(h1, h2)` intact). */
export function splitSelectorList(list: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of list) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.filter((p) => p.trim() !== '');
}

/** Scope every style rule in `css` to `scope`, keeping @media/@supports/@container wrappers. */
export function scopeCss(css: string, scope: string): string {
  // Parse via a temporary <style media="not all">: parsed by the browser but never applied.
  const style = document.createElement('style');
  style.media = 'not all';
  style.textContent = css;
  document.head.appendChild(style);
  const sheet = style.sheet as CSSStyleSheet | null;
  if (!sheet) {
    style.remove();
    return '';
  }

  const walk = (rules: CSSRuleList): string =>
    Array.from(rules)
      .map((rule) => {
        if (rule instanceof CSSStyleRule || 'selectorText' in rule) {
          const r = rule as CSSStyleRule;
          const selectors = splitSelectorList(r.selectorText).map((sel) => scopeSelector(sel, scope));
          return `${selectors.join(', ')} { ${r.style.cssText} }`;
        }
        const grouping = rule as CSSRule & { cssRules?: CSSRuleList; conditionText?: string; media?: MediaList };
        if (grouping.cssRules && /^@(media|supports|container)/.test(rule.cssText)) {
          const prelude = rule.cssText.slice(0, rule.cssText.indexOf('{')).trim();
          return `${prelude} { ${walk(grouping.cssRules)} }`;
        }
        // @font-face, @keyframes, @property etc. are global by nature; @import is dropped.
        return rule.cssText.startsWith('@import') ? '' : rule.cssText;
      })
      .filter(Boolean)
      .join('\n');

  try {
    return walk(sheet.cssRules);
  } finally {
    style.remove();
  }
}

/** Load the site's stylesheet into the editor, scoped to `.bs-site-scope`. Fails silently. */
export function useSiteCanvasStyles(href = '/site-assets/tokens.css'): void {
  useEffect(() => {
    let cancelled = false;
    fetch(href, { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.text() : ''))
      .then((css) => {
        if (cancelled || !css) return;
        const scoped = scopeCss(css, `.${SITE_SCOPE_CLASS}`);
        const el = document.getElementById(STYLE_ELEMENT_ID) ?? document.createElement('style');
        el.id = STYLE_ELEMENT_ID;
        el.textContent = scoped;
        // First in <head>, as on the live site where tokens.css loads before the block styles,
        // so the block styles win ties.
        if (!el.isConnected) document.head.prepend(el);
      })
      .catch(() => {
        // No site stylesheet (e.g. the Vite dev server): the canvas keeps the editor defaults.
      });
    return () => {
      cancelled = true;
      document.getElementById(STYLE_ELEMENT_ID)?.remove();
    };
  }, [href]);
}
