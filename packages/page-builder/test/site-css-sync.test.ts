import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * The editor (packages/page-builder/src/styles.css) and the live site
 * (core/public/site-assets/page-builder.css) must use the same stylesheet. They had drifted by
 * 225 lines, so editor-only features (reveal animations, container queries, focus styles) never
 * reached visitors. Fix a failure with: node tools/sync-site-css.mjs
 */
describe('site page-builder.css is generated from the package stylesheet', () => {
  it('matches styles.css exactly (after the generated-file header)', () => {
    const source = readFileSync(resolve(__dirname, '../src/styles.css'), 'utf8').replace(/\r\n/g, '\n');
    const site = readFileSync(resolve(__dirname, '../../../core/public/site-assets/page-builder.css'), 'utf8').replace(/\r\n/g, '\n');
    expect(site.startsWith('/* GENERATED from packages/page-builder/src/styles.css')).toBe(true);
    expect(site.slice(site.indexOf('\n') + 1)).toBe(source);
  });
});
