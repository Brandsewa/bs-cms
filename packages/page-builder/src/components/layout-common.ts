import React from 'react';
import type { ResponsiveOverrides } from '../responsive.js';

export type LayoutHtmlTag =
  | 'div'
  | 'section'
  | 'main'
  | 'header'
  | 'footer'
  | 'article'
  | 'aside'
  | 'nav'
  | 'li';

export interface SpacingValue {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
  unit?: string;
}

export interface LayoutSettings {
  // Content Tab
  tag?: LayoutHtmlTag;
  link?: string;
  linkTarget?: '_self' | '_blank';
  customId?: string;
  deferRendering?: boolean;
  revealAnimation?: 'none' | 'fade-up';

  // Style Tab - Layout & Flexbox
  display?: 'flex' | 'grid' | 'block' | 'inline-flex' | 'inline-block' | 'none';
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  alignItems?: 'flex-start' | 'center' | 'flex-end' | 'stretch' | 'baseline';
  justifyContent?:
    | 'flex-start'
    | 'center'
    | 'flex-end'
    | 'space-between'
    | 'space-around'
    | 'space-evenly';
  flexWrap?: 'nowrap' | 'wrap' | 'wrap-reverse';
  /** Row layouts stack their children full-width on narrow screens unless set to false. */
  stackOnMobile?: boolean;
  gap?: string;
  rowGap?: string;
  columnGap?: string;
  gapUnit?: string;

  // Style Tab - CSS Grid
  gridColumns?: number | string;
  gridRows?: number | string;
  gridMinMax?: boolean;
  gridMinColumnWidth?: string;
  gridTemplateColumns?: string;
  gridTemplateRows?: string;
  gridRowGap?: string;
  gridColumnGap?: string;
  gridGapUnit?: string;
  gridAutoFlow?: 'row' | 'column' | 'dense' | 'row dense' | 'column dense';
  justifyItems?: 'start' | 'center' | 'end' | 'stretch';

  // Flex Child Sizing
  flexGrow?: number | string;
  flexShrink?: number | string;
  flexBasis?: string;

  // Style Tab - Spacing (Box Model)
  margin?: SpacingValue;
  padding?: SpacingValue;

  // Style Tab - Sizing
  width?: string;
  maxWidth?: string;
  minWidth?: string;
  height?: string;
  minHeight?: string;
  overflow?: 'visible' | 'hidden' | 'scroll' | 'auto';

  // Style Tab - Background
  backgroundColor?: string;
  backgroundImage?: string;
  backgroundSize?: 'cover' | 'contain' | 'auto';
  backgroundPosition?: string;
  backgroundRepeat?: 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';

  // Style Tab - Border & Radius
  borderWidth?: string;
  borderStyle?: 'none' | 'solid' | 'dashed' | 'dotted' | 'double';
  borderColor?: string;
  borderRadius?: string;
  boxShadow?: string;

  // Style Tab - Typography (Inherited)
  color?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  lineHeight?: string;
  letterSpacing?: string;

  // Style Tab - Custom CSS & Classes
  customClass?: string;

  // Responsive per-breakpoint overrides (tablet <= 1024px, mobile <= 767px)
  responsive?: ResponsiveOverrides<LayoutSettings>;
}

export const defaultSectionSettings: LayoutSettings = {
  tag: 'section',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  justifyContent: 'flex-start',
  flexWrap: 'nowrap',
  width: '100%',
  padding: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  margin: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  rowGap: '0',
  columnGap: '0',
  gapUnit: 'px',
  backgroundColor: '',
};

export const defaultContainerSettings: LayoutSettings = {
  tag: 'div',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  justifyContent: 'flex-start',
  flexWrap: 'nowrap',
  width: '100%',
  maxWidth: '',
  margin: { top: '0', right: 'auto', bottom: '0', left: 'auto', unit: 'px' },
  padding: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  rowGap: '0',
  columnGap: '0',
  gapUnit: 'px',
};

export const defaultBlockSettings: LayoutSettings = {
  tag: 'div',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  justifyContent: 'flex-start',
  flexWrap: 'nowrap',
  width: '',
  margin: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  padding: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  rowGap: '0',
  columnGap: '0',
  gapUnit: 'px',
};

export function formatSideValue(val?: string, unit = 'px'): string | undefined {
  if (!val && val !== '0') return undefined;
  const trimmed = String(val).trim();
  if (trimmed === '') return undefined;
  if (trimmed.toLowerCase() === 'auto') return 'auto';
  // If already contains a CSS unit (px, rem, %, em, vh, vw), return as is
  if (/^[0-9.-]+$/.test(trimmed)) {
    return `${trimmed}${unit}`;
  }
  return trimmed;
}

/** True when the layout lays its children out in a row (flex, row direction). */
export function isRowLayout(s: LayoutSettings = {}): boolean {
  const display = s.display || 'flex';
  return (display === 'flex' || display === 'inline-flex') && (s.flexDirection === 'row' || s.flexDirection === 'row-reverse');
}

/** True when a layout element has explicit custom width or flex sizing configured. */
export function hasCustomFlexSize(
  s: LayoutSettings = {},
  kind: 'section' | 'container' | 'block' = 'block',
): boolean {
  const rawWidth = typeof s.width === 'string' ? s.width.trim().toLowerCase() : '';
  const hasWidth =
    rawWidth !== '' &&
    rawWidth !== 'auto' &&
    !(kind !== 'block' && rawWidth === '100%');
  const hasBasis = typeof s.flexBasis === 'string' && s.flexBasis.trim() !== '';
  const hasGrow = typeof s.flexGrow !== 'undefined' && String(s.flexGrow).trim() !== '';
  const hasShrink = typeof s.flexShrink !== 'undefined' && String(s.flexShrink).trim() !== '';
  return hasWidth || hasBasis || hasGrow || hasShrink;
}

/**
 * CSS classes for Section/Container/Block. Mirrored by PuckRenderer::layoutClasses() in PHP;
 * keep the two in sync (tested on both sides).
 */
export function layoutClassNames(s: LayoutSettings = {}, kind: 'section' | 'container' | 'block'): string {
  const row = isRowLayout(s);
  return [
    `bs-${kind}`,
    row && s.flexWrap !== 'wrap' && s.flexWrap !== 'wrap-reverse' ? 'bs-layout--row' : '',
    hasCustomFlexSize(s, kind) ? 'bs-has-custom-size' : '',
    kind === 'section' && s.deferRendering ? 'bs-section--deferred' : '',
    s.revealAnimation === 'fade-up' ? 'bs-reveal-fade-up' : '',
    row && s.stackOnMobile !== false ? 'bs-layout--stack-mobile' : '',
    s.customClass,
  ]
    .filter(Boolean)
    .join(' ');
}

export function computeLayoutStyles(
  s: LayoutSettings = {},
  kind: 'section' | 'container' | 'block' | 'widget' = 'container'
): React.CSSProperties {
  const styles: React.CSSProperties = {};

  // Display & Flexbox
  const display = s.display || (kind === 'widget' ? undefined : 'flex');
  if (display) {
    styles.display = display;
  }

  if (display === 'flex' || display === 'inline-flex') {
    if (s.flexDirection) styles.flexDirection = s.flexDirection;
    if (s.alignItems) styles.alignItems = s.alignItems;
    if (s.justifyContent) styles.justifyContent = s.justifyContent;
    if (s.flexWrap) styles.flexWrap = s.flexWrap;
    const gUnit = s.gapUnit || 'px';
    const hasRowGap = s.rowGap !== undefined && s.rowGap !== '';
    const hasColGap = s.columnGap !== undefined && s.columnGap !== '';
    const hasGap = s.gap !== undefined && s.gap !== '';
    const hasNonZeroRow = hasRowGap && String(s.rowGap).trim() !== '0';
    const hasNonZeroCol = hasColGap && String(s.columnGap).trim() !== '0';
    if (hasGap && !hasNonZeroRow && !hasNonZeroCol) {
      styles.gap = formatSideValue(s.gap, gUnit);
    } else if (hasRowGap || hasColGap) {
      if (hasRowGap) styles.rowGap = formatSideValue(s.rowGap, gUnit);
      if (hasColGap) styles.columnGap = formatSideValue(s.columnGap, gUnit);
    }
  }

  if (display === 'grid') {
    const customCols = typeof s.gridTemplateColumns === 'string' ? s.gridTemplateColumns.trim() : '';
    const colsNum = Number(s.gridColumns);
    if (customCols) {
      styles.gridTemplateColumns = customCols;
    } else if (Number.isFinite(colsNum) && colsNum >= 1) {
      const count = Math.min(12, Math.max(1, Math.round(colsNum)));
      const minW = s.gridMinMax ? (s.gridMinColumnWidth?.trim() || '0px') : '0';
      styles.gridTemplateColumns = `repeat(${count}, minmax(${minW}, 1fr))`;
    }

    const customRows = typeof s.gridTemplateRows === 'string' ? s.gridTemplateRows.trim() : '';
    const rowsNum = Number(s.gridRows);
    if (customRows) {
      styles.gridTemplateRows = customRows;
    } else if (Number.isFinite(rowsNum) && rowsNum >= 1) {
      const count = Math.min(12, Math.max(1, Math.round(rowsNum)));
      styles.gridTemplateRows = `repeat(${count}, minmax(0, 1fr))`;
    }

    const gUnit = s.gridGapUnit || s.gapUnit || 'px';
    const rGap = s.gridRowGap !== undefined && s.gridRowGap !== '' ? s.gridRowGap : s.rowGap;
    const cGap = s.gridColumnGap !== undefined && s.gridColumnGap !== '' ? s.gridColumnGap : s.columnGap;
    if (rGap !== undefined && rGap !== '') {
      styles.rowGap = formatSideValue(rGap, gUnit);
    }
    if (cGap !== undefined && cGap !== '') {
      styles.columnGap = formatSideValue(cGap, gUnit);
    }
    if (s.gridAutoFlow) styles.gridAutoFlow = s.gridAutoFlow;
    if (s.alignItems) styles.alignItems = s.alignItems;
    if (s.justifyItems) styles.justifyItems = s.justifyItems;
    if (s.justifyContent) styles.justifyContent = s.justifyContent;
  }

  // Flex Child Sizing
  if (typeof s.flexGrow !== 'undefined' && s.flexGrow !== '') {
    styles.flexGrow = Number(s.flexGrow);
  }
  if (typeof s.flexShrink !== 'undefined' && s.flexShrink !== '') {
    styles.flexShrink = Number(s.flexShrink);
  }
  if (s.flexBasis) {
    styles.flexBasis = s.flexBasis;
  }

  // Margin (with auto centering for Container)
  const mUnit = s.margin?.unit || 'px';
  if (s.margin?.top) styles.marginTop = formatSideValue(s.margin.top, mUnit);
  if (s.margin?.right) styles.marginRight = formatSideValue(s.margin.right, mUnit);
  if (s.margin?.bottom) styles.marginBottom = formatSideValue(s.margin.bottom, mUnit);
  if (s.margin?.left) styles.marginLeft = formatSideValue(s.margin.left, mUnit);

  // If container and margin was not explicitly customized, ensure auto horizontal centering
  if (kind === 'container' && !s.margin?.left && !s.margin?.right) {
    styles.marginLeft = 'auto';
    styles.marginRight = 'auto';
  }

  // Padding
  const pUnit = s.padding?.unit || 'px';
  if (s.padding?.top) styles.paddingTop = formatSideValue(s.padding.top, pUnit);
  if (s.padding?.right) styles.paddingRight = formatSideValue(s.padding.right, pUnit);
  if (s.padding?.bottom) styles.paddingBottom = formatSideValue(s.padding.bottom, pUnit);
  if (s.padding?.left) styles.paddingLeft = formatSideValue(s.padding.left, pUnit);

  // Sizing
  if (s.width) styles.width = s.width;
  if (s.maxWidth) styles.maxWidth = s.maxWidth;
  if (s.minWidth) styles.minWidth = s.minWidth;
  if (s.height) styles.height = s.height;
  if (s.minHeight) styles.minHeight = s.minHeight;
  if (s.overflow) styles.overflow = s.overflow;

  // Section default width is 100%
  if (kind === 'section' && !styles.width) {
    styles.width = '100%';
  }
  // Container inherits Site Max Width from Theme Settings (default 1200px)
  if (kind === 'container') {
    if (!styles.width) styles.width = '100%';
    if (!styles.maxWidth) styles.maxWidth = 'var(--site-width, 1200px)';
  }

  // Background
  if (s.backgroundColor) styles.backgroundColor = s.backgroundColor;
  if (s.backgroundImage) {
    const bg = s.backgroundImage.trim();
    const isBgUrl = bg.startsWith('http') || bg.startsWith('/') || bg.startsWith('./') || bg.startsWith('data:');
    if (isBgUrl) {
      styles.backgroundImage = `url("${bg}")`;
      // Preserve natural dimensions & aspect ratio without unwanted stretching or tiling
      styles.backgroundSize = s.backgroundSize || 'contain';
      styles.backgroundPosition = s.backgroundPosition || 'center center';
      styles.backgroundRepeat = s.backgroundRepeat || 'no-repeat';
    } else {
      styles.backgroundImage = bg;
      if (s.backgroundSize) styles.backgroundSize = s.backgroundSize;
      if (s.backgroundPosition) styles.backgroundPosition = s.backgroundPosition;
      if (s.backgroundRepeat) styles.backgroundRepeat = s.backgroundRepeat;
    }
  } else {
    if (s.backgroundSize) styles.backgroundSize = s.backgroundSize;
    if (s.backgroundPosition) styles.backgroundPosition = s.backgroundPosition;
    if (s.backgroundRepeat) styles.backgroundRepeat = s.backgroundRepeat;
  }

  // Border & Radius
  if (s.borderWidth) styles.borderWidth = s.borderWidth;
  if (s.borderStyle && s.borderStyle !== 'none') styles.borderStyle = s.borderStyle;
  if (s.borderColor) styles.borderColor = s.borderColor;
  if (s.borderRadius) styles.borderRadius = s.borderRadius;
  if (s.boxShadow && s.boxShadow !== 'none') styles.boxShadow = s.boxShadow;

  // Typography (inherited)
  if (s.color) {
    styles.color = s.color;
    // Theme headings and outline buttons use these variables rather than inheriting `color`,
    // so set them too; otherwise text on a dark section background stays dark (review P2-3).
    const vars = styles as Record<string, string>;
    vars['--color-heading'] = s.color;
    vars['--color-text'] = s.color;
    vars['--bs-outline-color'] = s.color;
  }
  if (s.textAlign) styles.textAlign = s.textAlign;
  if (s.lineHeight) styles.lineHeight = s.lineHeight;
  if (s.letterSpacing) styles.letterSpacing = formatSideValue(s.letterSpacing, 'px');

  return styles;
}
