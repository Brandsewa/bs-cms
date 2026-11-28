import type { ComponentData } from '@puckeditor/core';
import { componentTypes } from './components/index.js';
import type { PuckData } from './types.js';
import { isSafeMediaUrl } from './url.js';

export { isSafeMediaUrl };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Defensive normalizer for untrusted page data (database rows, imports,
 * hand-edited JSON). Rules:
 *
 * - non-object input yields empty page data (`{ root: {}, content: [] }`);
 * - component rows whose `type` is not in the known set are dropped
 *   (defaults to the eight page-builder types; pass a custom set to allow
 *   config-specific extensions);
 * - `props` is ensured to be an object carrying a non-empty string `id`
 *   (generated as `` `${type}-${index}` `` when missing);
 * - non-array `content` becomes an empty array;
 * - `root` and `zones` are passed through only when they are objects, with
 *   every zone's contents filtered like `content`.
 *
 * Never throws: an unexpected failure returns empty page data.
 */
export function sanitizePuckData(
  data: unknown,
  knownTypes: Iterable<string> = componentTypes,
): PuckData {
  const empty: PuckData = { root: {}, content: [] };
  try {
    if (!isRecord(data)) return empty;

    const types = knownTypes instanceof Set ? knownTypes : new Set(knownTypes);
    const content = sanitizeContent(data['content'], types);
    const root = (isRecord(data['root']) ? data['root'] : {}) as PuckData['root'];

    const rawZones = data['zones'];
    if (!isRecord(rawZones)) return { root, content };

    const zones: NonNullable<PuckData['zones']> = {};
    for (const [name, zoneContent] of Object.entries(rawZones)) {
      zones[name] = sanitizeContent(zoneContent, types);
    }
    return { root, content, zones };
  } catch {
    return empty;
  }
}

/** Filter + normalize one content array (root content or a zone). */
function sanitizeContent(value: unknown, types: ReadonlySet<string>): PuckData['content'] {
  if (!Array.isArray(value)) return [];
  const items: PuckData['content'] = [];
  for (let index = 0; index < value.length; index++) {
    const item = sanitizeItem(value[index], index, types);
    if (item) items.push(item);
  }
  return items;
}

/** Sanitize HTML string in RichText/Text blocks against XSS vectors. */
export function sanitizeRichTextHtml(rawHtml: string): string {
  if (typeof rawHtml !== 'string') return '';

  const decodeEntities = (value: string): string =>
    value
      .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
        const code = Number.parseInt(hex, 16);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
      })
      .replace(/&#([0-9]+);?/g, (_, dec) => {
        const code = Number.parseInt(dec, 10);
        return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
      });

  const stripUnsafe = (input: string): string => {
    let out = input;
    // Remove dangerous elements completely (including svg/math/iframe/script/style/form/base/object/embed)
    out = out.replace(
      /<\s*(script|style|iframe|object|embed|svg|math|form|base|meta|link|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
      '',
    );
    out = out.replace(
      /<\s*(script|style|iframe|object|embed|svg|math|form|base|meta|link|template)\b[^>]*\/?\s*>/gi,
      '',
    );

    // Strip inline event-handler attributes regardless of leading delimiter (whitespace, /, quote, control)
    let prev = '';
    while (prev !== out) {
      prev = out;
      out = out.replace(
        /(<[^>]*?)\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
        '$1',
      );
      out = out.replace(
        /(<[^>]*?(?:[\/"']|\x00))on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
        '$1',
      );
    }

    // Neutralize unsafe URI schemes (including entity/whitespace obfuscation) in URI attributes
    out = out.replace(
      /\b(href|src|action|formaction|xlink:href|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (_m, attr: string, dq?: string, sq?: string, uq?: string) => {
        const rawVal = dq ?? sq ?? uq ?? '';
        const normalized = decodeEntities(rawVal).replace(/[\x00-\x20]+/g, '').toLowerCase();
        if (
          normalized.startsWith('javascript:') ||
          normalized.startsWith('vbscript:') ||
          normalized.startsWith('data:')
        ) {
          return `${attr}="#"`;
        }
        return `${attr}="${rawVal}"`;
      },
    );

    return out;
  };

  let sanitized = rawHtml;
  let last = '';
  while (last !== sanitized) {
    last = sanitized;
    sanitized = stripUnsafe(sanitized);
  }
  return sanitized;
}

/** Filter + normalize a single component row; null when the row is unusable. */
function sanitizeItem(
  raw: unknown,
  index: number,
  types: ReadonlySet<string>,
): ComponentData | null {
  if (!isRecord(raw)) return null;
  const type = raw['type'];
  if (typeof type !== 'string' || !types.has(type)) return null;

  const props = isRecord(raw['props']) ? { ...raw['props'] } : {};
  const id = props['id'];
  const safeId = typeof id === 'string' && id.length > 0 ? id : `${type}-${index}`;
  props['id'] = safeId;

  if (type === 'RichText' && typeof props['html'] === 'string') {
    props['html'] = sanitizeRichTextHtml(props['html']);
  }
  if (
    type === 'Text' &&
    isRecord(props['settings']) &&
    typeof props['settings']['text'] === 'string'
  ) {
    props['settings']['text'] = sanitizeRichTextHtml(props['settings']['text']);
  }
  if (type === 'ImageBlock' && props['src'] !== undefined && !isSafeMediaUrl(props['src'])) {
    props['src'] = '';
  }

  return { type, props } as unknown as ComponentData;
}
