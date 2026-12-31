import type { ComponentData } from '@puckeditor/core';
import { extractPageTheme, generateThemeCss } from './theme.js';
import type { PuckData } from './types.js';

export type Breakpoint = 'desktop' | 'tablet' | 'mobile';

export interface ResponsiveOverrides<T = Record<string, unknown>> {
  tablet?: Partial<T>;
  mobile?: Partial<T>;
}

export interface SpacingLike {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
  unit?: string;
}

const SAFE_CSS_DISALLOWED = /[;{}<>\\]|expression\s*\(|javascript:|vbscript:|data:text\/html/i;

/** Validate that a CSS property value cannot break out of a declaration. */
export function isSafeCssValue(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (trimmed === '' || trimmed.length > 512) return false;
  return !SAFE_CSS_DISALLOWED.test(trimmed);
}

function formatSide(val?: string, unit = 'px'): string | undefined {
  if (val === undefined || val === null) return undefined;
  const trimmed = String(val).trim();
  if (trimmed === '') return undefined;
  if (trimmed.toLowerCase() === 'auto') return 'auto';
  if (/^[0-9.-]+$/.test(trimmed)) {
    return `${trimmed}${unit}`;
  }
  return trimmed;
}

function escapeAttrValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * Convert a single breakpoint's override object into safe CSS declarations.
 * Uses `!important` so media-query and editor-viewport rules override inline styles.
 */
export function settingsToCssDeclarations(s: Record<string, unknown>): string[] {
  const decls: string[] = [];
  const push = (prop: string, val: unknown) => {
    if (isSafeCssValue(val)) {
      decls.push(`${prop}: ${val.trim()} !important`);
    }
  };

  // Display & Flexbox
  if (typeof s.display === 'string' && s.display) push('display', s.display);
  if (typeof s.flexDirection === 'string' && s.flexDirection) push('flex-direction', s.flexDirection);
  if (typeof s.alignItems === 'string' && s.alignItems) push('align-items', s.alignItems);
  if (typeof s.justifyContent === 'string' && s.justifyContent) push('justify-content', s.justifyContent);
  if (typeof s.flexWrap === 'string' && s.flexWrap) push('flex-wrap', s.flexWrap);
  if (typeof s.gap === 'string' && s.gap.trim() !== '') {
    const gUnit = typeof s.gapUnit === 'string' && s.gapUnit ? s.gapUnit : 'px';
    push('gap', formatSide(s.gap, gUnit));
  }
  if (typeof s.rowGap === 'string' && s.rowGap.trim() !== '') {
    const gUnit = typeof s.gapUnit === 'string' && s.gapUnit ? s.gapUnit : 'px';
    push('row-gap', formatSide(s.rowGap, gUnit));
  }
  if (typeof s.columnGap === 'string' && s.columnGap.trim() !== '') {
    const gUnit = typeof s.gapUnit === 'string' && s.gapUnit ? s.gapUnit : 'px';
    push('column-gap', formatSide(s.columnGap, gUnit));
  }
  if (s.flexGrow !== undefined && s.flexGrow !== '') push('flex-grow', String(s.flexGrow));
  if (s.flexShrink !== undefined && s.flexShrink !== '') push('flex-shrink', String(s.flexShrink));
  if (typeof s.flexBasis === 'string' && s.flexBasis) push('flex-basis', s.flexBasis);

  // CSS Grid
  if (typeof s.gridTemplateColumns === 'string' && s.gridTemplateColumns.trim() !== '') {
    push('grid-template-columns', s.gridTemplateColumns);
  } else if (s.gridColumns !== undefined && s.gridColumns !== '') {
    const colsNum = Number(s.gridColumns);
    if (Number.isFinite(colsNum) && colsNum >= 1) {
      const count = Math.min(12, Math.max(1, Math.round(colsNum)));
      const minW = s.gridMinMax && isSafeCssValue(s.gridMinColumnWidth) ? s.gridMinColumnWidth.trim() : '0';
      push('grid-template-columns', `repeat(${count}, minmax(${minW}, 1fr))`);
    }
  }
  if (typeof s.gridTemplateRows === 'string' && s.gridTemplateRows.trim() !== '') {
    push('grid-template-rows', s.gridTemplateRows);
  } else if (s.gridRows !== undefined && s.gridRows !== '') {
    const rowsNum = Number(s.gridRows);
    if (Number.isFinite(rowsNum) && rowsNum >= 1) {
      const count = Math.min(12, Math.max(1, Math.round(rowsNum)));
      push('grid-template-rows', `repeat(${count}, minmax(0, 1fr))`);
    }
  }
  const gridGapUnit = typeof s.gridGapUnit === 'string' && s.gridGapUnit ? s.gridGapUnit : (typeof s.gapUnit === 'string' && s.gapUnit ? s.gapUnit : 'px');
  if (typeof s.gridRowGap === 'string' && s.gridRowGap.trim() !== '') {
    push('row-gap', formatSide(s.gridRowGap, gridGapUnit));
  }
  if (typeof s.gridColumnGap === 'string' && s.gridColumnGap.trim() !== '') {
    push('column-gap', formatSide(s.gridColumnGap, gridGapUnit));
  }
  if (typeof s.gridAutoFlow === 'string' && s.gridAutoFlow) push('grid-auto-flow', s.gridAutoFlow);
  if (typeof s.justifyItems === 'string' && s.justifyItems) push('justify-items', s.justifyItems);

  // Spacing (margin & padding)
  const margin = s.margin as SpacingLike | undefined;
  if (margin && typeof margin === 'object') {
    const mUnit = margin.unit || 'px';
    if (margin.top) push('margin-top', formatSide(margin.top, mUnit));
    if (margin.right) push('margin-right', formatSide(margin.right, mUnit));
    if (margin.bottom) push('margin-bottom', formatSide(margin.bottom, mUnit));
    if (margin.left) push('margin-left', formatSide(margin.left, mUnit));
  }
  const padding = s.padding as SpacingLike | undefined;
  if (padding && typeof padding === 'object') {
    const pUnit = padding.unit || 'px';
    if (padding.top) push('padding-top', formatSide(padding.top, pUnit));
    if (padding.right) push('padding-right', formatSide(padding.right, pUnit));
    if (padding.bottom) push('padding-bottom', formatSide(padding.bottom, pUnit));
    if (padding.left) push('padding-left', formatSide(padding.left, pUnit));
  }

  // Sizing & Positioning
  if (typeof s.width === 'string' && s.width) push('width', s.width);
  if (typeof s.maxWidth === 'string' && s.maxWidth) push('max-width', s.maxWidth);
  if (typeof s.minWidth === 'string' && s.minWidth) push('min-width', s.minWidth);
  if (typeof s.height === 'string' && s.height) push('height', s.height);
  if (typeof s.minHeight === 'string' && s.minHeight) push('min-height', s.minHeight);
  if (typeof s.containerWidth === 'string' && s.containerWidth) push('width', s.containerWidth);
  if (typeof s.containerHeight === 'string' && s.containerHeight) push('height', s.containerHeight);
  if (typeof s.overflow === 'string' && s.overflow) push('overflow', s.overflow);
  if (typeof s.aspectRatio === 'string' && s.aspectRatio) push('aspect-ratio', s.aspectRatio);
  if (typeof s.objectFit === 'string' && s.objectFit) push('object-fit', s.objectFit);
  if (typeof s.objectPosition === 'string' && s.objectPosition) push('object-position', s.objectPosition);
  if (typeof s.position === 'string' && s.position) push('position', s.position);
  if (typeof s.zIndex === 'number' && Number.isFinite(s.zIndex)) push('z-index', String(s.zIndex));

  // Background
  if (typeof s.backgroundColor === 'string' && s.backgroundColor) push('background-color', s.backgroundColor);
  if (typeof s.backgroundSize === 'string' && s.backgroundSize) push('background-size', s.backgroundSize);
  if (typeof s.backgroundPosition === 'string' && s.backgroundPosition) push('background-position', s.backgroundPosition);
  if (typeof s.backgroundRepeat === 'string' && s.backgroundRepeat) push('background-repeat', s.backgroundRepeat);

  // Border, Radius & Shadow
  if (typeof s.borderWidth === 'string' && s.borderWidth) push('border-width', s.borderWidth);
  if (typeof s.borderStyle === 'string' && s.borderStyle) push('border-style', s.borderStyle);
  if (typeof s.borderColor === 'string' && s.borderColor) push('border-color', s.borderColor);
  if (typeof s.borderRadius === 'string' && s.borderRadius) push('border-radius', s.borderRadius);
  if (typeof s.boxShadow === 'string' && s.boxShadow) push('box-shadow', s.boxShadow);

  // Typography & Icon
  if (typeof s.color === 'string' && s.color) {
    push('color', s.color);
    push('--color-heading', s.color);
    push('--color-text', s.color);
    push('--bs-outline-color', s.color);
  }
  if (typeof s.fontFamily === 'string' && s.fontFamily) push('font-family', s.fontFamily);
  if (typeof s.fontSize === 'string' && s.fontSize) {
    push('font-size', formatSide(s.fontSize, 'px'));
  }
  if (typeof s.size === 'string' && s.size) {
    push('font-size', formatSide(s.size, 'px'));
  }
  if (typeof s.fontWeight === 'string' && s.fontWeight) push('font-weight', s.fontWeight);
  if (typeof s.lineHeight === 'string' && s.lineHeight) push('line-height', s.lineHeight);
  if (typeof s.letterSpacing === 'string' && s.letterSpacing) {
    push('letter-spacing', formatSide(s.letterSpacing, 'px'));
  }
  if (typeof s.textAlign === 'string' && s.textAlign) push('text-align', s.textAlign);
  if (typeof s.align === 'string' && s.align) push('text-align', s.align);
  if (typeof s.textTransform === 'string' && s.textTransform) push('text-transform', s.textTransform);
  if (typeof s.textDecoration === 'string' && s.textDecoration) push('text-decoration', s.textDecoration);
  if (typeof s.fontStyle === 'string' && s.fontStyle) push('font-style', s.fontStyle);
  if (typeof s.opacity === 'string' && s.opacity) push('opacity', s.opacity);

  return decls;
}

function collectComponents(data: PuckData): ComponentData[] {
  const items: ComponentData[] = [];
  if (Array.isArray(data.content)) {
    items.push(...data.content);
  }
  if (data.zones && typeof data.zones === 'object') {
    for (const zoneItems of Object.values(data.zones)) {
      if (Array.isArray(zoneItems)) {
        items.push(...zoneItems);
      }
    }
  }
  return items;
}

/**
 * Generate responsive CSS rules for all components in `data` that define
 * `settings.responsive.tablet` or `settings.responsive.mobile`.
 *
 * - `'media'` mode emits `@media (max-width: 1024px)` and `@media (max-width: 767px)`.
 * - `'editor'` mode emits `.bs-puck-editor[data-viewport="tablet|mobile"]` rules
 *   so the admin canvas previews breakpoints without an iframe.
 */
export function generateResponsiveCss(data: PuckData, mode: 'media' | 'editor' = 'media'): string {
  const themeCss = generateThemeCss(extractPageTheme(data), mode);
  const tabletRules: string[] = [];
  const mobileRules: string[] = [];

  for (const item of collectComponents(data)) {
    const props = (item?.props ?? {}) as Record<string, unknown>;
    const rawSettings = (
      props.settings && typeof props.settings === 'object' && !Array.isArray(props.settings)
        ? props.settings
        : props
    ) as Record<string, unknown>;

    const responsive = rawSettings.responsive as ResponsiveOverrides | undefined;
    if (!responsive || typeof responsive !== 'object') continue;

    const rawId =
      typeof rawSettings.customId === 'string' && rawSettings.customId.trim() !== ''
        ? rawSettings.customId.trim()
        : typeof props.id === 'string'
          ? props.id
          : '';
    if (!rawId) continue;

    const sel = `[id="${escapeAttrValue(rawId)}"]`;

    if (responsive.tablet && typeof responsive.tablet === 'object') {
      const decls = settingsToCssDeclarations(responsive.tablet as Record<string, unknown>);
      if (decls.length > 0) {
        if (mode === 'editor') {
          tabletRules.push(
            `.bs-puck-editor[data-viewport="tablet"] ${sel} { ${decls.join('; ')}; }`,
          );
        } else {
          tabletRules.push(`${sel} { ${decls.join('; ')}; }`);
        }
      }
    }

    if (responsive.mobile && typeof responsive.mobile === 'object') {
      const decls = settingsToCssDeclarations(responsive.mobile as Record<string, unknown>);
      if (decls.length > 0) {
        if (mode === 'editor') {
          mobileRules.push(
            `.bs-puck-editor[data-viewport="mobile"] ${sel} { ${decls.join('; ')}; }`,
          );
        } else {
          mobileRules.push(`${sel} { ${decls.join('; ')}; }`);
        }
      }
    }
  }

  if (mode === 'editor') {
    const parts = [themeCss, ...tabletRules, ...mobileRules].filter(Boolean);
    return parts.join('\n');
  }

  const blocks: string[] = [];
  if (themeCss) {
    blocks.push(themeCss);
  }
  if (tabletRules.length > 0) {
    blocks.push(`@media (min-width: 768px) and (max-width: 1024px) {\n  ${tabletRules.join('\n  ')}\n}`);
  }
  if (mobileRules.length > 0) {
    blocks.push(`@media (max-width: 767px) {\n  ${mobileRules.join('\n  ')}\n}`);
  }
  return blocks.join('\n');
}

/**
 * Return a merged view of `settings` for `bp` (desktop -> tablet -> mobile),
 * so Style tab inputs automatically display inherited or overridden values.
 */
export function resolveEffectiveSettings<T extends Record<string, unknown>>(
  settings: T,
  bp: Breakpoint,
): T {
  if (bp === 'desktop') return settings;
  const resp = (settings as { responsive?: ResponsiveOverrides<T> }).responsive;
  const tablet = resp?.tablet ?? {};
  if (bp === 'tablet') {
    return { ...settings, ...tablet };
  }
  const mobile = resp?.mobile ?? {};
  return { ...settings, ...mobile };
}

/**
 * Read the effective value of `key` for the given breakpoint without
 * cascading tablet overrides into mobile.
 */
export function getResponsiveValue<T extends Record<string, unknown>, K extends keyof T>(
  settings: T,
  bp: Breakpoint,
  key: K,
): T[K] {
  if (bp === 'desktop') return settings[key];
  const resp = (settings as { responsive?: ResponsiveOverrides<T> }).responsive;
  if (bp === 'tablet') {
    const val = resp?.tablet?.[key];
    return val !== undefined ? (val as T[K]) : settings[key];
  }
  const mob = resp?.mobile?.[key];
  if (mob !== undefined) return mob as T[K];
  return settings[key];
}

/**
 * Apply a partial patch to either root `settings` (desktop) or `settings.responsive[bp]`.
 */
export function applyResponsivePatch<T extends Record<string, unknown>>(
  settings: T,
  bp: Breakpoint,
  patch: Partial<T>,
): T {
  if (bp === 'desktop') {
    return { ...settings, ...patch };
  }
  const prevResp = (settings as { responsive?: ResponsiveOverrides<T> }).responsive ?? {};
  const prevBp = prevResp[bp] ?? {};
  return {
    ...settings,
    responsive: {
      ...prevResp,
      [bp]: {
        ...prevBp,
        ...patch,
      },
    },
  };
}

/**
 * Remove one or more overridden keys from `settings.responsive[bp]`.
 */
export function clearResponsiveKeys<T extends Record<string, unknown>>(
  settings: T,
  bp: Breakpoint,
  keys?: (keyof T)[],
): T {
  if (bp === 'desktop') return settings;
  const prevResp = (settings as { responsive?: ResponsiveOverrides<T> }).responsive;
  if (!prevResp || !prevResp[bp]) return settings;

  if (!keys) {
    const nextResp = { ...prevResp };
    delete nextResp[bp];
    const hasAny = Object.keys(nextResp).length > 0;
    if (!hasAny) {
      const rest = { ...settings };
      delete (rest as { responsive?: unknown }).responsive;
      return rest;
    }
    return { ...settings, responsive: nextResp };
  }

  const nextBp = { ...prevResp[bp] };
  for (const k of keys) {
    delete nextBp[k];
  }
  const nextResp = { ...prevResp };
  if (Object.keys(nextBp).length === 0) {
    delete nextResp[bp];
  } else {
    nextResp[bp] = nextBp;
  }
  if (Object.keys(nextResp).length === 0) {
    const rest = { ...settings };
    delete (rest as { responsive?: unknown }).responsive;
    return rest;
  }
  return { ...settings, responsive: nextResp };
}

/**
 * Returns true if any of `keys` (or any key if omitted) is overridden on `bp`.
 */
export function hasResponsiveOverride<T extends Record<string, unknown>>(
  settings: T,
  bp: Breakpoint,
  keys?: (keyof T)[],
): boolean {
  if (bp === 'desktop') return false;
  const prevResp = (settings as { responsive?: ResponsiveOverrides<T> }).responsive;
  const bpObj = prevResp?.[bp];
  if (!bpObj) return false;
  if (!keys) return Object.keys(bpObj).length > 0;
  return keys.some((k) => bpObj[k] !== undefined);
}
