import { isSafeCssValue, type Breakpoint } from './responsive.js';
import type { PuckData } from './types.js';

export type HeadingLevel = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

export interface ThemeHeadingStyle {
  fontSize?: string;
  lineHeight?: string;
  letterSpacing?: string;
  fontWeight?: string;
}

export interface ThemeBreakpointTokens {
  bodySize?: string;
  bodyLineHeight?: string;
  letterSpacing?: string;
  siteWidth?: string;
  sectionPaddingY?: string;
  sectionPaddingX?: string;
  elementGap?: string;
  headings?: Partial<Record<HeadingLevel, ThemeHeadingStyle>>;
}

export interface ThemeColorTokens {
  primary?: string;
  primaryHover?: string;
  secondary?: string;
  accent?: string;
  background?: string;
  surface?: string;
  heading?: string;
  text?: string;
  textSecondary?: string;
  muted?: string;
  border?: string;
  buttonBg?: string;
  buttonText?: string;
  buttonHoverBg?: string;
  buttonHoverText?: string;
}

export interface ThemeTypographyTokens {
  headingFont?: string;
  bodyFont?: string;
  monoFont?: string;
}

export interface ThemeShapeTokens {
  buttonRadius?: string;
  buttonBorderWidth?: string;
  cardRadius?: string;
  cardBorderWidth?: string;
  cardShadow?: string;
  imageRadius?: string;
}

export interface HeaderStripSettings {
  enabled?: boolean;
  text?: string;
  linkText?: string;
  linkUrl?: string;
  backgroundColor?: string;
  textColor?: string;
  paddingY?: string;
}

export interface HeaderSettings {
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  sticky?: boolean;
  maxWidth?: string;
  paddingY?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  strip?: HeaderStripSettings;
}

export interface FooterSettings {
  backgroundColor?: string;
  textColor?: string;
  headingColor?: string;
  borderColor?: string;
  linkColor?: string;
  linkHoverColor?: string;
  columns?: 2 | 3 | 4;
  maxWidth?: string;
  paddingY?: string;
  showBrand?: boolean;
  copyrightText?: string;
}

export interface PageThemeSettings {
  preset?: string;
  colors?: ThemeColorTokens;
  darkColors?: ThemeColorTokens;
  typography?: ThemeTypographyTokens;
  shapes?: ThemeShapeTokens;
  breakpoints?: Partial<Record<Breakpoint, ThemeBreakpointTokens>>;
  header?: HeaderSettings;
  footer?: FooterSettings;
}

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  swatch: [string, string, string];
  theme: PageThemeSettings;
}

export const THEME_FONT_STACKS: Record<string, { label: string; stack: string }> = {
  'serif-display': {
    label: 'Editorial Serif (Georgia)',
    stack: "Georgia, 'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', serif",
  },
  'sans-modern': {
    label: 'Modern Sans (System UI)',
    stack: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  },
  'sans-humanist': {
    label: 'Humanist Sans (Segoe / Helvetica)',
    stack: "'Segoe UI', Frutiger, 'Helvetica Neue', Arial, sans-serif",
  },
  'dm-sans': {
    label: 'DM Sans',
    stack: "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  'fira-sans': {
    label: 'Fira Sans',
    stack: "'Fira Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  'serif-body': {
    label: 'Classic Serif (Palatino)',
    stack: "'Iowan Old Style', 'Palatino Linotype', Georgia, 'Times New Roman', serif",
  },
  'mono-technical': {
    label: 'Technical Mono',
    stack: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace",
  },
};

export const THEME_SHADOWS: Record<string, string> = {
  none: 'none',
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.12), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'editorial-forest',
    name: 'Editorial Forest',
    description: 'Deep pine green with warm cream surfaces and editorial serif headings.',
    swatch: ['#1e3d2b', '#f7f5ee', '#20301f'],
    theme: {
      preset: 'editorial-forest',
      colors: {
        primary: '#1e3d2b',
        primaryHover: '#152b1e',
        secondary: '#3a5a40',
        accent: '#2d6a4f',
        background: '#f7f5ee',
        surface: '#fdfcf8',
        heading: '#1c2a22',
        text: '#20301f',
        textSecondary: '#4a5a4e',
        muted: '#75816f',
        border: '#e3dfd2',
        buttonBg: '#1e3d2b',
        buttonText: '#ffffff',
        buttonHoverBg: '#152b1e',
        buttonHoverText: '#ffffff',
      },
      typography: {
        headingFont: 'serif-display',
        bodyFont: 'sans-modern',
        monoFont: 'mono-technical',
      },
      shapes: {
        buttonRadius: '6px',
        buttonBorderWidth: '1px',
        cardRadius: '10px',
        cardBorderWidth: '1px',
        cardShadow: 'sm',
        imageRadius: '10px',
      },
      breakpoints: {
        desktop: {
          siteWidth: '1200px',
          bodySize: '16px',
          bodyLineHeight: '1.65',
          sectionPaddingY: '48px',
          sectionPaddingX: '24px',
          elementGap: '16px',
          headings: {
            h1: { fontSize: '48px', lineHeight: '1.15', fontWeight: '700' },
            h2: { fontSize: '36px', lineHeight: '1.2', fontWeight: '700' },
            h3: { fontSize: '28px', lineHeight: '1.25', fontWeight: '600' },
            h4: { fontSize: '22px', lineHeight: '1.3', fontWeight: '600' },
            h5: { fontSize: '18px', lineHeight: '1.35', fontWeight: '600' },
            h6: { fontSize: '15px', lineHeight: '1.4', fontWeight: '600' },
          },
        },
        tablet: {
          bodySize: '15px',
          sectionPaddingY: '36px',
          sectionPaddingX: '20px',
          headings: {
            h1: { fontSize: '38px' },
            h2: { fontSize: '30px' },
            h3: { fontSize: '24px' },
          },
        },
        mobile: {
          bodySize: '15px',
          sectionPaddingY: '28px',
          sectionPaddingX: '16px',
          elementGap: '12px',
          headings: {
            h1: { fontSize: '30px' },
            h2: { fontSize: '24px' },
            h3: { fontSize: '20px' },
          },
        },
      },
    },
  },
  {
    id: 'midnight-slate',
    name: 'Midnight Slate',
    description: 'Crisp SaaS blue accents with clean neutral surfaces and modern sans.',
    swatch: ['#2563eb', '#ffffff', '#0f172a'],
    theme: {
      preset: 'midnight-slate',
      colors: {
        primary: '#2563eb',
        primaryHover: '#1d4ed8',
        secondary: '#475569',
        accent: '#0284c7',
        background: '#ffffff',
        surface: '#f8fafc',
        heading: '#0f172a',
        text: '#334155',
        textSecondary: '#475569',
        muted: '#64748b',
        border: '#e2e8f0',
        buttonBg: '#2563eb',
        buttonText: '#ffffff',
        buttonHoverBg: '#1d4ed8',
        buttonHoverText: '#ffffff',
      },
      typography: {
        headingFont: 'sans-modern',
        bodyFont: 'sans-modern',
        monoFont: 'mono-technical',
      },
      shapes: {
        buttonRadius: '8px',
        buttonBorderWidth: '1px',
        cardRadius: '12px',
        cardBorderWidth: '1px',
        cardShadow: 'md',
        imageRadius: '12px',
      },
    },
  },
  {
    id: 'warm-terracotta',
    name: 'Warm Terracotta',
    description: 'Earthy burnt sienna on sunlit sand with humanist sans typography.',
    swatch: ['#c2410c', '#faf7f2', '#292524'],
    theme: {
      preset: 'warm-terracotta',
      colors: {
        primary: '#c2410c',
        primaryHover: '#9a3412',
        secondary: '#78350f',
        accent: '#d97706',
        background: '#faf7f2',
        surface: '#fffdfb',
        heading: '#1c1917',
        text: '#292524',
        textSecondary: '#57534e',
        muted: '#78716c',
        border: '#e7e5e4',
        buttonBg: '#c2410c',
        buttonText: '#ffffff',
        buttonHoverBg: '#9a3412',
        buttonHoverText: '#ffffff',
      },
      typography: {
        headingFont: 'serif-body',
        bodyFont: 'sans-humanist',
        monoFont: 'mono-technical',
      },
      shapes: {
        buttonRadius: '999px',
        buttonBorderWidth: '1px',
        cardRadius: '16px',
        cardBorderWidth: '1px',
        cardShadow: 'sm',
        imageRadius: '16px',
      },
    },
  },
  {
    id: 'ocean-teal',
    name: 'Ocean Teal',
    description: 'Refreshing deep teal with cool mist surfaces and balanced proportions.',
    swatch: ['#0f766e', '#f0fdfa', '#134e4a'],
    theme: {
      preset: 'ocean-teal',
      colors: {
        primary: '#0f766e',
        primaryHover: '#115e59',
        secondary: '#0369a1',
        accent: '#0d9488',
        background: '#f8fafc',
        surface: '#ffffff',
        heading: '#0f172a',
        text: '#1e293b',
        textSecondary: '#475569',
        muted: '#64748b',
        border: '#cbd5e1',
        buttonBg: '#0f766e',
        buttonText: '#ffffff',
        buttonHoverBg: '#115e59',
        buttonHoverText: '#ffffff',
      },
      typography: {
        headingFont: 'sans-humanist',
        bodyFont: 'sans-modern',
        monoFont: 'mono-technical',
      },
      shapes: {
        buttonRadius: '6px',
        buttonBorderWidth: '1px',
        cardRadius: '10px',
        cardBorderWidth: '1px',
        cardShadow: 'md',
        imageRadius: '10px',
      },
    },
  },
  {
    id: 'minimal-mono',
    name: 'Minimalist Mono',
    description: 'High-contrast monochrome editorial style with sharp 0px geometry.',
    swatch: ['#18181b', '#ffffff', '#52525b'],
    theme: {
      preset: 'minimal-mono',
      colors: {
        primary: '#18181b',
        primaryHover: '#3f3f46',
        secondary: '#52525b',
        accent: '#18181b',
        background: '#ffffff',
        surface: '#fafafa',
        heading: '#09090b',
        text: '#18181b',
        textSecondary: '#52525b',
        muted: '#71717a',
        border: '#e4e4e7',
        buttonBg: '#18181b',
        buttonText: '#ffffff',
        buttonHoverBg: '#3f3f46',
        buttonHoverText: '#ffffff',
      },
      typography: {
        headingFont: 'sans-modern',
        bodyFont: 'sans-modern',
        monoFont: 'mono-technical',
      },
      shapes: {
        buttonRadius: '0px',
        buttonBorderWidth: '1px',
        cardRadius: '0px',
        cardBorderWidth: '1px',
        cardShadow: 'none',
        imageRadius: '0px',
      },
    },
  },
];

export function extractPageTheme(data: PuckData | Record<string, unknown> | null | undefined): PageThemeSettings | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const root = (data as { root?: unknown }).root;
  if (!root || typeof root !== 'object') return undefined;
  const rootProps = (root as { props?: unknown }).props;
  if (rootProps && typeof rootProps === 'object' && 'theme' in rootProps) {
    const t = (rootProps as { theme?: unknown }).theme;
    if (t && typeof t === 'object' && !Array.isArray(t)) return t as PageThemeSettings;
  }
  if ('theme' in root) {
    const t = (root as { theme?: unknown }).theme;
    if (t && typeof t === 'object' && !Array.isArray(t)) return t as PageThemeSettings;
  }
  return undefined;
}

function buildColorDeclarations(colors: ThemeColorTokens | undefined): string[] {
  if (!colors) return [];
  const decls: string[] = [];
  const push = (cssVar: string, val: unknown) => {
    if (isSafeCssValue(val)) {
      decls.push(`${cssVar}: ${val.trim()}`);
    }
  };
  push('--color-primary', colors.primary);
  push('--color-primary-hover', colors.primaryHover);
  push('--color-secondary', colors.secondary);
  push('--color-accent', colors.accent);
  push('--bs-color-accent', colors.accent ?? colors.primary);
  push('--color-bg', colors.background);
  push('--color-surface', colors.surface);
  push('--bs-surface', colors.surface);
  push('--color-heading', colors.heading);
  push('--color-text', colors.text);
  push('--color-text-secondary', colors.textSecondary);
  push('--color-muted', colors.muted);
  push('--bs-text-muted', colors.muted);
  push('--color-border', colors.border);
  push('--btn-bg', colors.buttonBg);
  push('--btn-fg', colors.buttonText);
  push('--btn-hover-bg', colors.buttonHoverBg);
  push('--btn-hover-fg', colors.buttonHoverText);
  return decls;
}

function buildBreakpointRules(
  bp: ThemeBreakpointTokens | undefined,
  scopeSel: string,
): string[] {
  if (!bp) return [];
  const rules: string[] = [];
  const scopeVars: string[] = [];

  if (isSafeCssValue(bp.siteWidth)) {
    scopeVars.push(`--site-width: ${bp.siteWidth.trim()}`);
  }
  if (isSafeCssValue(bp.bodySize)) {
    scopeVars.push(`font-size: ${bp.bodySize.trim()}`);
  }
  if (isSafeCssValue(bp.bodyLineHeight)) {
    scopeVars.push(`line-height: ${bp.bodyLineHeight.trim()}`);
  }
  if (isSafeCssValue(bp.letterSpacing)) {
    scopeVars.push(`letter-spacing: ${bp.letterSpacing.trim()}`);
  }
  if (isSafeCssValue(bp.elementGap)) {
    scopeVars.push(`--bs-theme-gap: ${bp.elementGap.trim()}`);
  }
  if (scopeVars.length > 0) {
    rules.push(`${scopeSel} { ${scopeVars.join('; ')}; }`);
  }

  const secDecls: string[] = [];
  if (isSafeCssValue(bp.sectionPaddingY)) {
    secDecls.push(`padding-block: ${bp.sectionPaddingY.trim()}`);
  }
  if (isSafeCssValue(bp.sectionPaddingX)) {
    secDecls.push(`padding-inline: ${bp.sectionPaddingX.trim()}`);
  }
  if (secDecls.length > 0) {
    rules.push(`${scopeSel} .bs-section { ${secDecls.join('; ')}; }`);
  }

  if (isSafeCssValue(bp.elementGap)) {
    rules.push(`${scopeSel} .bs-container, ${scopeSel} .bs-block { gap: ${bp.elementGap.trim()}; }`);
  }

  if (bp.headings && typeof bp.headings === 'object') {
    const levels: HeadingLevel[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
    for (const lvl of levels) {
      const h = bp.headings[lvl];
      if (!h) continue;
      const hDecls: string[] = [];
      if (isSafeCssValue(h.fontSize)) hDecls.push(`font-size: ${h.fontSize.trim()}`);
      if (isSafeCssValue(h.lineHeight)) hDecls.push(`line-height: ${h.lineHeight.trim()}`);
      if (isSafeCssValue(h.letterSpacing)) hDecls.push(`letter-spacing: ${h.letterSpacing.trim()}`);
      if (isSafeCssValue(h.fontWeight)) hDecls.push(`font-weight: ${h.fontWeight.trim()}`);
      if (hDecls.length > 0) {
        rules.push(`${scopeSel} ${lvl}, ${scopeSel} .bs-heading ${lvl} { ${hDecls.join('; ')}; }`);
      }
    }
  }

  return rules;
}

/**
 * Compile PageThemeSettings into scoped CSS for either the live site (`'media'`)
 * or the Puck editor canvas (`'editor'`).
 */
export function generateThemeCss(
  theme: PageThemeSettings | undefined,
  mode: 'media' | 'editor' = 'media',
  scope = '.bs-site-scope',
): string {
  if (!theme || typeof theme !== 'object') return '';

  const blocks: string[] = [];
  const rootSel = mode === 'editor' ? scope : `:root, ${scope}`;

  // 1. Light / default colors + typography + shapes
  const baseVars = buildColorDeclarations(theme.colors);
  const typo = theme.typography;
  if (typo) {
    const hStack = typo.headingFont ? THEME_FONT_STACKS[typo.headingFont]?.stack : undefined;
    const bStack = typo.bodyFont ? THEME_FONT_STACKS[typo.bodyFont]?.stack : undefined;
    const mStack = typo.monoFont ? THEME_FONT_STACKS[typo.monoFont]?.stack : undefined;
    if (hStack) baseVars.push(`--font-serif: ${hStack}`);
    if (bStack) baseVars.push(`--font-sans: ${bStack}`);
    if (mStack) baseVars.push(`--font-mono: ${mStack}`);
  }

  const shapes = theme.shapes;
  if (shapes) {
    if (isSafeCssValue(shapes.buttonRadius)) baseVars.push(`--btn-radius: ${shapes.buttonRadius.trim()}`);
    if (isSafeCssValue(shapes.buttonBorderWidth)) baseVars.push(`--btn-bw: ${shapes.buttonBorderWidth.trim()}`);
    if (isSafeCssValue(shapes.cardRadius)) baseVars.push(`--card-radius: ${shapes.cardRadius.trim()}`);
    if (isSafeCssValue(shapes.cardBorderWidth)) baseVars.push(`--card-bw: ${shapes.cardBorderWidth.trim()}`);
    if (isSafeCssValue(shapes.imageRadius)) baseVars.push(`--image-radius: ${shapes.imageRadius.trim()}`);
    if (shapes.cardShadow && THEME_SHADOWS[shapes.cardShadow]) {
      baseVars.push(`--card-shadow: ${THEME_SHADOWS[shapes.cardShadow]}`);
    }
  }

  if (baseVars.length > 0) {
    blocks.push(`${rootSel} { ${baseVars.join('; ')}; }`);
  }

  // Apply base background, text color & font-family to the canvas/page scope
  const surfaceRules: string[] = [];
  if (isSafeCssValue(theme.colors?.background)) {
    surfaceRules.push(`background-color: var(--color-bg)`);
  }
  if (isSafeCssValue(theme.colors?.text)) {
    surfaceRules.push(`color: var(--color-text)`);
  }
  if (typo?.bodyFont && THEME_FONT_STACKS[typo.bodyFont]) {
    surfaceRules.push(`font-family: var(--font-sans)`);
  }
  if (surfaceRules.length > 0) {
    blocks.push(`${scope} { ${surfaceRules.join('; ')}; }`);
  }

  if (isSafeCssValue(theme.colors?.heading) || (typo?.headingFont && THEME_FONT_STACKS[typo.headingFont])) {
    const hBase: string[] = [];
    if (isSafeCssValue(theme.colors?.heading)) hBase.push('color: var(--color-heading)');
    if (typo?.headingFont && THEME_FONT_STACKS[typo.headingFont]) hBase.push('font-family: var(--font-serif)');
    blocks.push(`${scope} h1, ${scope} h2, ${scope} h3, ${scope} h4, ${scope} h5, ${scope} h6 { ${hBase.join('; ')}; }`);
  }

  if (shapes?.cardRadius || shapes?.cardShadow || shapes?.cardBorderWidth) {
    const cardDecls: string[] = [];
    if (isSafeCssValue(shapes.cardRadius)) cardDecls.push('border-radius: var(--card-radius)');
    if (isSafeCssValue(shapes.cardBorderWidth)) cardDecls.push('border-width: var(--card-bw)');
    if (shapes.cardShadow && THEME_SHADOWS[shapes.cardShadow]) cardDecls.push('box-shadow: var(--card-shadow)');
    if (cardDecls.length > 0) {
      blocks.push(`${scope} .bs-icon-box, ${scope} .bs-testimonial-card, ${scope} .bs-accordion { ${cardDecls.join('; ')}; }`);
    }
  }

  // 2. Dark color overrides (live site media query)
  const darkVars = buildColorDeclarations(theme.darkColors);
  if (darkVars.length > 0 && mode === 'media') {
    blocks.push(`@media (prefers-color-scheme: dark) {\n  ${rootSel} { ${darkVars.join('; ')}; }\n}`);
  }

  // 2b. Header & Footer settings
  const hdr = theme.header;
  if (hdr) {
    const hVars: string[] = [];
    if (isSafeCssValue(hdr.backgroundColor)) hVars.push(`background-color: ${hdr.backgroundColor.trim()}`);
    if (isSafeCssValue(hdr.textColor)) hVars.push(`color: ${hdr.textColor.trim()}`);
    if (isSafeCssValue(hdr.borderColor)) hVars.push(`border-bottom-color: ${hdr.borderColor.trim()}`);
    if (hdr.sticky === false) hVars.push('position: relative');
    if (hdr.sticky === true) hVars.push('position: sticky; top: 0; z-index: 40');
    if (hVars.length > 0) {
      blocks.push(`${scope} .bs-site-header, header { ${hVars.join('; ')}; }`);
    }
    if (isSafeCssValue(hdr.maxWidth)) {
      blocks.push(`${scope} .bs-site-header__inner, .site-nav { max-width: ${hdr.maxWidth.trim()}; }`);
    }
    if (isSafeCssValue(hdr.paddingY)) {
      blocks.push(`${scope} .bs-site-header__inner, .site-nav { padding-block: ${hdr.paddingY.trim()}; }`);
    }
    if (isSafeCssValue(hdr.textColor)) {
      blocks.push(`${scope} .bs-site-header a, .site-nav a { color: ${hdr.textColor.trim()}; }`);
    }
    const strip = hdr.strip;
    if (strip) {
      const sDecls: string[] = [];
      if (isSafeCssValue(strip.backgroundColor)) sDecls.push(`background-color: ${strip.backgroundColor.trim()}`);
      if (isSafeCssValue(strip.textColor)) sDecls.push(`color: ${strip.textColor.trim()}`);
      if (isSafeCssValue(strip.paddingY)) sDecls.push(`padding-block: ${strip.paddingY.trim()}`);
      if (sDecls.length > 0) {
        blocks.push(`${scope} .bs-header-strip, .bs-header-strip { ${sDecls.join('; ')}; }`);
      }
      if (isSafeCssValue(strip.textColor)) {
        blocks.push(`${scope} .bs-header-strip a, .bs-header-strip a { color: ${strip.textColor.trim()}; }`);
      }
    }
  }

  const ftr = theme.footer;
  if (ftr) {
    const fDecls: string[] = [];
    if (isSafeCssValue(ftr.backgroundColor)) fDecls.push(`background-color: ${ftr.backgroundColor.trim()}`);
    if (isSafeCssValue(ftr.textColor)) fDecls.push(`color: ${ftr.textColor.trim()}`);
    if (isSafeCssValue(ftr.borderColor)) fDecls.push(`border-top-color: ${ftr.borderColor.trim()}`);
    if (isSafeCssValue(ftr.paddingY)) fDecls.push(`padding-block: ${ftr.paddingY.trim()}`);
    if (fDecls.length > 0) {
      blocks.push(`${scope} .bs-site-footer, footer { ${fDecls.join('; ')}; }`);
    }
    if (isSafeCssValue(ftr.maxWidth)) {
      blocks.push(`${scope} .bs-site-footer__inner, .footer-grid, .footer-bottom { max-width: ${ftr.maxWidth.trim()}; }`);
    }
    if (isSafeCssValue(ftr.headingColor)) {
      blocks.push(`${scope} .bs-site-footer .footer-h, .footer-h { color: ${ftr.headingColor.trim()}; }`);
    }
    if (isSafeCssValue(ftr.linkColor)) {
      blocks.push(`${scope} .bs-site-footer a, footer a { color: ${ftr.linkColor.trim()}; }`);
    }
    if (isSafeCssValue(ftr.linkHoverColor)) {
      blocks.push(`${scope} .bs-site-footer a:hover, footer a:hover { color: ${ftr.linkHoverColor.trim()}; }`);
    }
    if (ftr.columns && Number.isFinite(ftr.columns)) {
      blocks.push(`${scope} .bs-site-footer__grid, .footer-grid { --bs-footer-cols: ${ftr.columns}; }`);
    }
  }

  // 3. Breakpoint rules (Desktop -> Tablet -> Mobile)
  const bps = theme.breakpoints;
  if (bps) {
    const desktopRules = buildBreakpointRules(bps.desktop, scope);
    if (desktopRules.length > 0) {
      blocks.push(...desktopRules);
    }

    if (mode === 'editor') {
      const tabletScope = `.bs-puck-editor[data-viewport="tablet"] ${scope}, .bs-puck-editor[data-viewport="mobile"] ${scope}`;
      const tabletRules = buildBreakpointRules(bps.tablet, tabletScope);
      if (tabletRules.length > 0) {
        blocks.push(...tabletRules);
      }
      const mobileScope = `.bs-puck-editor[data-viewport="mobile"] ${scope}`;
      const mobileRules = buildBreakpointRules(bps.mobile, mobileScope);
      if (mobileRules.length > 0) {
        blocks.push(...mobileRules);
      }
    } else {
      const tabletRules = buildBreakpointRules(bps.tablet, scope);
      if (tabletRules.length > 0) {
        blocks.push(`@media (max-width: 1024px) {\n  ${tabletRules.join('\n  ')}\n}`);
      }
      const mobileRules = buildBreakpointRules(bps.mobile, scope);
      if (mobileRules.length > 0) {
        blocks.push(`@media (max-width: 767px) {\n  ${mobileRules.join('\n  ')}\n}`);
      }
    }
  }

  return blocks.join('\n');
}

function relativeLuminance(hex: string): number | null {
  const m = hex.trim().match(/^#?([0-9a-fA-F]{6})$/);
  if (!m || !m[1]) return null;
  const n = Number.parseInt(m[1], 16);
  const ch = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch((n >> 16) & 255) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}

/** WCAG 2.1 contrast ratio between two 6-digit hex colors (1..21), or null if invalid. */
export function computeContrastRatio(fgHex?: string, bgHex?: string): number | null {
  if (!fgHex || !bgHex) return null;
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  if (l1 === null || l2 === null) return null;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function wcagRating(ratio: number | null): { label: string; pass: boolean } {
  if (ratio === null) return { label: 'N/A', pass: true };
  if (ratio >= 7) return { label: `AAA (${ratio.toFixed(1)}:1)`, pass: true };
  if (ratio >= 4.5) return { label: `AA (${ratio.toFixed(1)}:1)`, pass: true };
  if (ratio >= 3) return { label: `AA Large (${ratio.toFixed(1)}:1)`, pass: false };
  return { label: `Fail (${ratio.toFixed(1)}:1)`, pass: false };
}
