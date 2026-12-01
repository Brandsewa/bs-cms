import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getAllIconNames } from '../src/components/lucide-icon';

/**
 * The editor's icon picker and the PHP site renderer must offer the same icons, otherwise
 * visitors see a fallback glyph instead of the icon the author picked (review P1-1).
 * If this fails after upgrading lucide-react, run: node tools/generate-lucide-icons.mjs
 */
describe('Lucide icon parity between editor and PHP renderer', () => {
  const phpTable = readFileSync(resolve(__dirname, '../../../core/resources/icons/lucide.php'), 'utf8');
  const phpNames = new Set([...phpTable.matchAll(/^ {4}'([a-z0-9-]+)' => /gm)].map((m) => m[1]));

  it('every icon offered in the picker has a server-side drawing', () => {
    const missing = getAllIconNames().filter((name) => !phpNames.has(name));
    expect(missing).toEqual([]);
  });

  it('the PHP table is the full set, not a subset', () => {
    expect(phpNames.size).toBe(new Set(getAllIconNames()).size);
  });
});
