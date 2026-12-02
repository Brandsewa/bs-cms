import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Icon-only <Button>s must carry an accessible name (aria-label / title / sr-only text),
 * otherwise screen readers announce them as just "button" (audit 2026-12-01, M3).
 * A static scan is used because many of these buttons only render with data present.
 */

const SRC = join(__dirname, '..');

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith('.tsx') && !path.endsWith('.test.tsx') ? [path] : [];
  });
}

/** Self-closing capitalised elements, i.e. icon components such as `<Trash2 className="…" />`. */
const ICON = /<[A-Z][\w.]*(?:\s(?:[^>{}]|\{[^{}]*\})*)?\/>/g;

/** Split children into top-level `{…}` expressions and the text between them. */
function splitExpressions(children: string): { text: string; exprs: string[] } {
  let text = '';
  const exprs: string[] = [];
  for (let i = 0; i < children.length; i++) {
    if (children[i] !== '{') {
      text += children[i];
      continue;
    }
    let depth = 0;
    let j = i;
    for (; j < children.length; j++) {
      if (children[j] === '{') depth++;
      else if (children[j] === '}' && --depth === 0) break;
    }
    exprs.push(children.slice(i + 1, j));
    i = j;
  }
  return { text, exprs };
}

/** True when the children render words: literal text, tagged text, or a value expression. */
function hasVisibleText(children: string): boolean {
  const { text, exprs } = splitExpressions(children);
  if (/[A-Za-z]{2,}/.test(text.replace(/<[^>]*>/g, ' '))) return true;
  return exprs.some((expr) => {
    const hadIcon = ICON.test(expr);
    ICON.lastIndex = 0;
    const rest = expr.replace(ICON, ' ');
    if (/>[^<{]*[A-Za-z]{2,}/.test(rest)) return true; // e.g. <span>Copied!</span>
    if (/['"`][^'"`]*[A-Za-z]{2,}[^'"`]*['"`]/.test(rest)) return true; // string literal
    return !hadIcon && rest.trim() !== ''; // a rendered value such as {action.label}
  });
}

export function findUnlabelledIconButtons(source: string, tag = 'Button'): number[] {
  const lines: number[] = [];
  const open = `<${tag}`;
  const close = `</${tag}>`;
  let i = 0;
  while ((i = source.indexOf(open, i)) !== -1) {
    if (!/[\s>]/.test(source[i + open.length] ?? '')) {
      i += open.length;
      continue;
    }
    // Find the end of the opening tag, skipping `>` inside `{...}` (e.g. arrow functions).
    let j = i + open.length;
    for (let depth = 0; j < source.length; j++) {
      const c = source[j];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
    }
    const attrs = source.slice(i, j);
    if (attrs.endsWith('/')) {
      i = j;
      continue;
    }
    const end = source.indexOf(close, j);
    const children = source.slice(j + 1, end).replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
    if (!hasVisibleText(children) && !/aria-label|aria-labelledby|title=|sr-only/.test(attrs + children)) {
      lines.push(source.slice(0, i).split('\n').length);
    }
    i = end;
  }
  return lines;
}

describe('icon-only buttons have accessible names', () => {
  it('detects an unlabelled icon button and accepts a labelled one', () => {
    expect(findUnlabelledIconButtons('<Button size="sm" onClick={() => go()}>\n  <Trash2 />\n</Button>')).toEqual([1]);
    expect(findUnlabelledIconButtons('<Button aria-label="Delete" onClick={() => go()}><Trash2 /></Button>')).toEqual([]);
    expect(findUnlabelledIconButtons('<Button onClick={save}><Save /> Save</Button>')).toEqual([]);
  });

  it('no admin source file has an unlabelled icon-only <Button> or <button>', () => {
    const offenders = tsxFiles(SRC).flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      return [...findUnlabelledIconButtons(source, 'Button'), ...findUnlabelledIconButtons(source, 'button')].map(
        (line) => `${relative(SRC, file)}:${line}`
      );
    });
    expect(offenders).toEqual([]);
  });
});
