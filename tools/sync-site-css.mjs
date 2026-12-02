#!/usr/bin/env node
/**
 * The page-builder stylesheet has ONE source: packages/page-builder/src/styles.css (used by the
 * editor). This copies it to core/public/site-assets/page-builder.css (served to visitors), so the
 * editor and the live site can no longer drift apart. A page-builder test fails if they differ.
 *
 * Usage: node tools/sync-site-css.mjs        (write)
 *        node tools/sync-site-css.mjs --check (exit 1 if out of sync)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'packages/page-builder/src/styles.css');
const dest = join(root, 'core/public/site-assets/page-builder.css');

export const HEADER =
  '/* GENERATED from packages/page-builder/src/styles.css by tools/sync-site-css.mjs. Edit the source, not this file. */\n';

export function buildSiteCss(source) {
  return HEADER + source.replace(/\r\n/g, '\n');
}

const expected = buildSiteCss(readFileSync(src, 'utf8'));
if (process.argv.includes('--check')) {
  const actual = readFileSync(dest, 'utf8').replace(/\r\n/g, '\n');
  if (actual !== expected) {
    console.error('core/public/site-assets/page-builder.css is out of sync. Run: node tools/sync-site-css.mjs');
    process.exit(1);
  }
  console.log('site page-builder.css is in sync');
} else {
  writeFileSync(dest, expected);
  console.log(`Wrote ${dest}`);
}
