/**
 * WCAG 2 contrast helpers for the editor's "hard to read" warning (review P2-3).
 * Only hex and rgb()/rgba() colours are understood; anything else returns null (no warning).
 */

/** Dark text the theme uses when a layout sets no text colour (matches --color-heading's fallback). */
export const THEME_DEFAULT_TEXT = '#1f2937';
export const LIGHT_TEXT = '#ffffff';
export const DARK_TEXT = '#111827';
/** WCAG AA for normal-size text. */
export const MIN_CONTRAST = 4.5;

export function parseColor(input: string | undefined | null): [number, number, number] | null {
  const value = (input || '').trim().toLowerCase();
  let m = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})([0-9a-f]{2})?$/);
  if (m) {
    const digits = m[1] ?? '';
    const hex = digits.length === 3 ? digits.split('').map((c) => c + c).join('') : digits;
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
  }
  m = value.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

function luminance([r, g, b]: [number, number, number]): number {
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio (1..21) between two colours, or null if either can't be parsed. */
export function contrastRatio(a: string | undefined | null, b: string | undefined | null): number | null {
  const ca = parseColor(a);
  const cb = parseColor(b);
  if (!ca || !cb) return null;
  const la = luminance(ca);
  const lb = luminance(cb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export interface ContrastAdvice {
  ratio: number;
  /** The light or dark text colour that reads best on this background. */
  suggestion: string;
}

/**
 * Advice when text on `background` would fail WCAG AA. `textColor` is the layout's chosen text
 * colour, or the theme default when none is set. Returns null when contrast is fine or unknown.
 */
export function contrastAdvice(background: string | undefined, textColor: string | undefined): ContrastAdvice | null {
  if (!background) return null;
  const ratio = contrastRatio(background, textColor || THEME_DEFAULT_TEXT);
  if (ratio === null || ratio >= MIN_CONTRAST) return null;
  const light = contrastRatio(background, LIGHT_TEXT) ?? 0;
  const dark = contrastRatio(background, DARK_TEXT) ?? 0;
  return { ratio, suggestion: light >= dark ? LIGHT_TEXT : DARK_TEXT };
}
