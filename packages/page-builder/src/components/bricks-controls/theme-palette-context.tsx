import React, { createContext, useContext } from 'react';
import type { PageThemeSettings } from '../../theme.js';

export interface ThemePaletteSwatch {
  label: string;
  value: string;
  group?: string;
}

const ThemePaletteContext = createContext<ThemePaletteSwatch[]>([]);

const DEFAULT_FALLBACK_SWATCHES: ThemePaletteSwatch[] = [
  { label: 'Black', value: '#000000', group: 'Neutral' },
  { label: 'White', value: '#ffffff', group: 'Neutral' },
  { label: 'Primary', value: '#1e3d2b', group: 'Theme' },
  { label: 'Background', value: '#f7f5ee', group: 'Theme' },
];

const THEME_COLOR_LABELS: Array<{ key: keyof NonNullable<PageThemeSettings['colors']>; label: string }> = [
  { key: 'primary', label: 'Primary' },
  { key: 'primaryHover', label: 'Primary Hover' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'accent', label: 'Accent' },
  { key: 'background', label: 'Background' },
  { key: 'surface', label: 'Surface' },
  { key: 'heading', label: 'Heading' },
  { key: 'text', label: 'Text' },
  { key: 'textSecondary', label: 'Text Secondary' },
  { key: 'muted', label: 'Muted' },
  { key: 'border', label: 'Border' },
  { key: 'buttonBg', label: 'Button Bg' },
  { key: 'buttonText', label: 'Button Text' },
  { key: 'buttonHoverBg', label: 'Button Hover Bg' },
  { key: 'buttonHoverText', label: 'Button Hover Text' },
];

const BRANDING_COLOR_LABELS: Array<{ key: string; label: string }> = [
  { key: 'color_primary', label: 'Site Primary' },
  { key: 'color_secondary', label: 'Site Secondary' },
  { key: 'color_accent', label: 'Site Accent' },
  { key: 'color_background', label: 'Site Background' },
  { key: 'color_heading', label: 'Site Heading' },
  { key: 'color_body_text', label: 'Site Body Text' },
  { key: 'color_card_bg', label: 'Site Surface' },
  { key: 'color_button_bg', label: 'Site Button Bg' },
  { key: 'color_button_text', label: 'Site Button Text' },
];

/**
 * Merge current page theme colors and global site branding colors into a
 * deduplicated swatch list for all builder color pickers.
 */
export function buildThemePalette(
  theme?: PageThemeSettings | null,
  branding?: Record<string, unknown> | null,
): ThemePaletteSwatch[] {
  const seen = new Set<string>();
  const out: ThemePaletteSwatch[] = [];

  const push = (label: string, raw: unknown, group: string) => {
    if (typeof raw !== 'string') return;
    const val = raw.trim();
    if (!val) return;
    const norm = val.toLowerCase();
    if (seen.has(norm)) return;
    seen.add(norm);
    out.push({ label, value: val, group });
  };

  if (theme?.colors) {
    for (const { key, label } of THEME_COLOR_LABELS) {
      push(label, theme.colors[key], 'Page Theme');
    }
  }

  if (branding && typeof branding === 'object') {
    for (const { key, label } of BRANDING_COLOR_LABELS) {
      push(label, branding[key], 'Global Brand');
    }
  }

  // Always offer pure black & white for quick contrast adjustments
  push('Black', '#000000', 'Neutral');
  push('White', '#ffffff', 'Neutral');

  return out.length > 0 ? out : DEFAULT_FALLBACK_SWATCHES;
}

export function ThemePaletteProvider({
  palette,
  children,
}: {
  palette: ThemePaletteSwatch[];
  children: React.ReactNode;
}) {
  return (
    <ThemePaletteContext.Provider value={palette}>
      {children}
    </ThemePaletteContext.Provider>
  );
}

export function useThemePalette(): ThemePaletteSwatch[] {
  const ctx = useContext(ThemePaletteContext);
  return ctx.length > 0 ? ctx : DEFAULT_FALLBACK_SWATCHES;
}
