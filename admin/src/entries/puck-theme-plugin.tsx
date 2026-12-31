import { useCallback, useMemo, useState } from 'react';
import { usePuck, type Plugin } from '@puckeditor/core';
import {
  BrxColorPicker,
  BrxSelect,
  THEME_FONT_STACKS,
  THEME_PRESETS,
  computeContrastRatio,
  extractPageTheme,
  useResponsiveBreakpoint,
  wcagRating,
  type Breakpoint,
  type HeadingLevel,
  type PageThemeSettings,
  type ThemeBreakpointTokens,
  type ThemeColorTokens,
  type ThemeShapeTokens,
  type ThemeTypographyTokens,
} from '@bs/page-builder';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  Monitor,
  Palette,
  RotateCcw,
  Smartphone,
  Sparkles,
  Tablet,
  Upload,
} from 'lucide-react';

const HEADING_LEVELS: HeadingLevel[] = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

const FONT_SELECT_OPTIONS = [
  { label: 'Site Default', value: '' },
  ...Object.entries(THEME_FONT_STACKS).map(([value, meta]) => ({
    label: meta.label,
    value,
  })),
];

const SHADOW_OPTIONS = [
  { label: 'Default', value: '' },
  { label: 'None', value: 'none' },
  { label: 'Subtle (SM)', value: 'sm' },
  { label: 'Medium (MD)', value: 'md' },
  { label: 'Elevated (LG)', value: 'lg' },
];

const WEIGHT_OPTIONS = [
  { label: 'Default', value: '' },
  { label: '100 Thin', value: '100' },
  { label: '200 ExtraLight', value: '200' },
  { label: '300 Light', value: '300' },
  { label: '400 Regular', value: '400' },
  { label: '500 Medium', value: '500' },
  { label: '600 SemiBold', value: '600' },
  { label: '700 Bold', value: '700' },
  { label: '800 ExtraBold', value: '800' },
  { label: '900 Black', value: '900' },
];

const RADIUS_PRESETS = ['0px', '4px', '6px', '10px', '16px', '999px'];

interface ColorFieldRowProps {
  label: string;
  value?: string;
  placeholder?: string;
  onChange: (val: string) => void;
}

function ColorFieldRow({ label, value, placeholder = 'auto', onChange }: ColorFieldRowProps) {
  return (
    <div className="bs-theme-field bs-theme-field--stacked">
      <span className="bs-theme-field__label">{label}</span>
      <BrxColorPicker
        compact
        value={value ?? ''}
        placeholder={placeholder}
        ariaLabel={label}
        onChange={onChange}
      />
    </div>
  );
}

interface SectionProps {
  title: string;
  defaultOpen?: boolean;
  badge?: string;
  children: React.ReactNode;
}

function ThemeSection({ title, defaultOpen = false, badge, children }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bs-theme-section">
      <button
        type="button"
        className="bs-theme-section__trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="bs-theme-section__title">
          {title}
          {badge ? <span className="bs-theme-badge">{badge}</span> : null}
        </span>
        <ChevronDown
          size={13}
          className={`bs-theme-section__chevron ${open ? 'is-open' : ''}`}
        />
      </button>
      {open ? <div className="bs-theme-section__body">{children}</div> : null}
    </div>
  );
}

function resolveBpValue<K extends keyof ThemeBreakpointTokens>(
  bps: PageThemeSettings['breakpoints'] | undefined,
  bp: Breakpoint,
  key: K,
): ThemeBreakpointTokens[K] | undefined {
  if (!bps) return undefined;
  if (bp === 'desktop') return bps.desktop?.[key];
  if (bp === 'tablet') return bps.tablet?.[key] ?? bps.desktop?.[key];
  return bps.mobile?.[key] ?? bps.tablet?.[key] ?? bps.desktop?.[key];
}

export function ThemePluginPanel() {
  const { appState, dispatch } = usePuck();
  const [breakpoint, setBreakpoint] = useResponsiveBreakpoint();
  const [colorMode, setColorMode] = useState<'light' | 'dark'>('light');
  const [activeHeading, setActiveHeading] = useState<HeadingLevel>('h1');
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  const theme = useMemo<PageThemeSettings>(
    () => extractPageTheme(appState.data) ?? {},
    [appState.data],
  );

  const commitTheme = useCallback(
    (nextTheme: PageThemeSettings | undefined) => {
      const prevRoot = (appState.data.root ?? {}) as Record<string, unknown>;
      const prevProps = ((prevRoot.props ?? {}) as Record<string, unknown>);
      const nextProps = { ...prevProps };
      if (nextTheme && Object.keys(nextTheme).length > 0) {
        nextProps.theme = nextTheme;
      } else {
        delete nextProps.theme;
      }
      dispatch({
        type: 'setData',
        data: {
          ...appState.data,
          root: {
            ...prevRoot,
            props: nextProps,
          },
        },
      });
    },
    [appState.data, dispatch],
  );

  const updateColor = useCallback(
    (key: keyof ThemeColorTokens, value: string) => {
      const bucket = colorMode === 'dark' ? 'darkColors' : 'colors';
      const prev = theme[bucket] ?? {};
      const nextBucket = { ...prev };
      if (value.trim() === '') {
        delete nextBucket[key];
      } else {
        nextBucket[key] = value;
      }
      commitTheme({ ...theme, preset: undefined, [bucket]: nextBucket });
    },
    [colorMode, commitTheme, theme],
  );

  const updateTypography = useCallback(
    (key: keyof ThemeTypographyTokens, value: string) => {
      const prev = theme.typography ?? {};
      const next = { ...prev };
      if (value === '') {
        delete next[key];
      } else {
        next[key] = value;
      }
      commitTheme({ ...theme, typography: next });
    },
    [commitTheme, theme],
  );

  const updateShape = useCallback(
    (key: keyof ThemeShapeTokens, value: string) => {
      const prev = theme.shapes ?? {};
      const next = { ...prev };
      if (value.trim() === '') {
        delete next[key];
      } else {
        next[key] = value;
      }
      commitTheme({ ...theme, shapes: next });
    },
    [commitTheme, theme],
  );

  const updateBreakpoint = useCallback(
    (patch: Partial<ThemeBreakpointTokens>) => {
      const prevBps = theme.breakpoints ?? {};
      const prevBp = prevBps[breakpoint] ?? {};
      const nextBp: ThemeBreakpointTokens = { ...prevBp, ...patch };
      for (const [k, v] of Object.entries(nextBp)) {
        if (v === '') delete (nextBp as Record<string, unknown>)[k];
      }
      commitTheme({
        ...theme,
        breakpoints: {
          ...prevBps,
          [breakpoint]: nextBp,
        },
      });
    },
    [breakpoint, commitTheme, theme],
  );

  const updateHeading = useCallback(
    (lvl: HeadingLevel, field: 'fontSize' | 'lineHeight' | 'letterSpacing' | 'fontWeight', value: string) => {
      const prevBps = theme.breakpoints ?? {};
      const prevBp = prevBps[breakpoint] ?? {};
      const prevHeadings = prevBp.headings ?? {};
      const prevLvl = prevHeadings[lvl] ?? {};
      const nextLvl = { ...prevLvl };
      if (value.trim() === '') {
        delete nextLvl[field];
      } else {
        nextLvl[field] = value;
      }
      const nextHeadings = { ...prevHeadings };
      if (Object.keys(nextLvl).length === 0) {
        delete nextHeadings[lvl];
      } else {
        nextHeadings[lvl] = nextLvl;
      }
      updateBreakpoint({ headings: nextHeadings });
    },
    [breakpoint, theme.breakpoints, updateBreakpoint],
  );

  const clearBreakpoint = useCallback(() => {
    if (breakpoint === 'desktop' || !theme.breakpoints?.[breakpoint]) return;
    const nextBps = { ...theme.breakpoints };
    delete nextBps[breakpoint];
    commitTheme({ ...theme, breakpoints: nextBps });
  }, [breakpoint, commitTheme, theme]);

  const activeColors = colorMode === 'dark' ? (theme.darkColors ?? {}) : (theme.colors ?? {});
  const bpOverrideCount = (bp: Breakpoint): boolean => {
    const b = theme.breakpoints?.[bp];
    if (!b) return false;
    return Object.keys(b).some((k) => {
      const v = (b as Record<string, unknown>)[k];
      if (k === 'headings' && v && typeof v === 'object') {
        return Object.keys(v).length > 0;
      }
      return v !== undefined && v !== '';
    });
  };

  // Live WCAG contrast checks
  const bodyContrast = wcagRating(
    computeContrastRatio(activeColors.text ?? '#20301f', activeColors.background ?? '#f7f5ee'),
  );
  const headingContrast = wcagRating(
    computeContrastRatio(activeColors.heading ?? '#1c2a22', activeColors.background ?? '#f7f5ee'),
  );
  const buttonContrast = wcagRating(
    computeContrastRatio(activeColors.buttonText ?? '#ffffff', activeColors.buttonBg ?? activeColors.primary ?? '#1e3d2b'),
  );

  const resolvedHeading = useMemo(() => {
    const bps = theme.breakpoints;
    const d = bps?.desktop?.headings?.[activeHeading];
    const t = bps?.tablet?.headings?.[activeHeading];
    const m = bps?.mobile?.headings?.[activeHeading];
    if (breakpoint === 'desktop') return d ?? {};
    if (breakpoint === 'tablet') return { ...d, ...t };
    return { ...d, ...t, ...m };
  }, [activeHeading, breakpoint, theme.breakpoints]);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(theme, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  const handleImportJson = () => {
    try {
      const parsed = JSON.parse(importText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setImportError('Theme JSON must be an object.');
        return;
      }
      commitTheme(parsed as PageThemeSettings);
      setImportError('');
      setImportOpen(false);
      setImportText('');
    } catch {
      setImportError('Invalid JSON format.');
    }
  };

  return (
    <div className="bs-theme-panel" data-testid="puck-theme-panel">
      {/* Breakpoint Switcher synced with editor canvas */}
      <div className="bs-theme-bp-bar">
        <div className="bs-theme-bp-pills" role="group" aria-label="Theme breakpoint">
          {(
            [
              { id: 'desktop', label: 'Desktop', icon: Monitor },
              { id: 'tablet', label: 'Tablet', icon: Tablet },
              { id: 'mobile', label: 'Mobile', icon: Smartphone },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = breakpoint === id;
            const hasOverride = id !== 'desktop' && bpOverrideCount(id);
            return (
              <button
                key={id}
                type="button"
                className={`bs-theme-bp-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => setBreakpoint(id)}
                title={`${label} settings`}
              >
                <Icon size={12} />
                <span>{label}</span>
                {hasOverride ? <span className="bs-theme-dot" aria-label="Has overrides" /> : null}
              </button>
            );
          })}
        </div>
        {breakpoint !== 'desktop' && bpOverrideCount(breakpoint) ? (
          <button
            type="button"
            className="bs-theme-icon-btn"
            onClick={clearBreakpoint}
            title={`Reset ${breakpoint} overrides`}
            aria-label={`Reset ${breakpoint} overrides`}
          >
            <RotateCcw size={12} />
          </button>
        ) : null}
      </div>

      {/* Presets Strip */}
      <ThemeSection title="Theme Presets" defaultOpen badge={theme.preset ? 'Active' : undefined}>
        <div className="bs-theme-presets">
          {THEME_PRESETS.map((preset) => {
            const isActive = theme.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                className={`bs-theme-preset-card ${isActive ? 'is-active' : ''}`}
                onClick={() => commitTheme(structuredClone(preset.theme))}
                title={preset.description}
              >
                <span className="bs-theme-preset-swatches" aria-hidden="true">
                  {preset.swatch.map((hex, i) => (
                    <span key={i} style={{ backgroundColor: hex }} />
                  ))}
                </span>
                <span className="bs-theme-preset-name">{preset.name}</span>
              </button>
            );
          })}
        </div>
        <div className="bs-theme-actions-row">
          <button
            type="button"
            className="bs-theme-action-btn"
            onClick={() => commitTheme(undefined)}
          >
            <RotateCcw size={11} />
            Reset to Site Default
          </button>
        </div>
      </ThemeSection>

      {/* Colors + WCAG Contrast Checker */}
      <ThemeSection title="Colors & Contrast" defaultOpen>
        <div className="bs-theme-mode-tabs" role="group" aria-label="Color palette mode">
          <button
            type="button"
            className={`bs-theme-mode-btn ${colorMode === 'light' ? 'is-active' : ''}`}
            onClick={() => setColorMode('light')}
          >
            Light Palette
          </button>
          <button
            type="button"
            className={`bs-theme-mode-btn ${colorMode === 'dark' ? 'is-active' : ''}`}
            onClick={() => setColorMode('dark')}
          >
            Dark Mode
          </button>
        </div>

        <div className="bs-theme-group-label">Brand</div>
        <ColorFieldRow label="Primary" value={activeColors.primary} onChange={(v) => updateColor('primary', v)} />
        <ColorFieldRow label="Primary Hover" value={activeColors.primaryHover} onChange={(v) => updateColor('primaryHover', v)} />
        <ColorFieldRow label="Secondary" value={activeColors.secondary} onChange={(v) => updateColor('secondary', v)} />
        <ColorFieldRow label="Accent" value={activeColors.accent} onChange={(v) => updateColor('accent', v)} />

        <div className="bs-theme-group-label">Surfaces & Text</div>
        <ColorFieldRow label="Background" value={activeColors.background} onChange={(v) => updateColor('background', v)} />
        <ColorFieldRow label="Card Surface" value={activeColors.surface} onChange={(v) => updateColor('surface', v)} />
        <ColorFieldRow label="Headings" value={activeColors.heading} onChange={(v) => updateColor('heading', v)} />
        <ColorFieldRow label="Body Text" value={activeColors.text} onChange={(v) => updateColor('text', v)} />
        <ColorFieldRow label="Muted Text" value={activeColors.muted} onChange={(v) => updateColor('muted', v)} />
        <ColorFieldRow label="Border" value={activeColors.border} onChange={(v) => updateColor('border', v)} />

        <div className="bs-theme-group-label">Interactive Buttons</div>
        <ColorFieldRow label="Button Bg" value={activeColors.buttonBg} onChange={(v) => updateColor('buttonBg', v)} />
        <ColorFieldRow label="Button Text" value={activeColors.buttonText} onChange={(v) => updateColor('buttonText', v)} />
        <ColorFieldRow label="Hover Bg" value={activeColors.buttonHoverBg} onChange={(v) => updateColor('buttonHoverBg', v)} />
        <ColorFieldRow label="Hover Text" value={activeColors.buttonHoverText} onChange={(v) => updateColor('buttonHoverText', v)} />

        {/* Live WCAG Contrast Audit */}
        <div className="bs-theme-contrast-box">
          <div className="bs-theme-contrast-title">
            <Sparkles size={11} />
            Live WCAG Contrast
          </div>
          <div className="bs-theme-contrast-grid">
            <span>Body / Bg</span>
            <span className={`bs-theme-contrast-pill ${bodyContrast.pass ? 'is-pass' : 'is-fail'}`}>
              {bodyContrast.label}
            </span>
            <span>Heading / Bg</span>
            <span className={`bs-theme-contrast-pill ${headingContrast.pass ? 'is-pass' : 'is-fail'}`}>
              {headingContrast.label}
            </span>
            <span>Button / Bg</span>
            <span className={`bs-theme-contrast-pill ${buttonContrast.pass ? 'is-pass' : 'is-fail'}`}>
              {buttonContrast.label}
            </span>
          </div>
        </div>
      </ThemeSection>

      {/* Breakpoint-Aware Typography */}
      <ThemeSection title="Typography & Headings" badge={breakpoint}>
        <div className="bs-theme-group-label">Font Families</div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Headings</span>
          <BrxSelect
            value={theme.typography?.headingFont ?? ''}
            options={FONT_SELECT_OPTIONS}
            ariaLabel="Heading font"
            onChange={(v) => updateTypography('headingFont', v)}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Body</span>
          <BrxSelect
            value={theme.typography?.bodyFont ?? ''}
            options={FONT_SELECT_OPTIONS}
            ariaLabel="Body font"
            onChange={(v) => updateTypography('bodyFont', v)}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Monospace</span>
          <BrxSelect
            value={theme.typography?.monoFont ?? ''}
            options={FONT_SELECT_OPTIONS}
            ariaLabel="Monospace font"
            onChange={(v) => updateTypography('monoFont', v)}
          />
        </div>

        <div className="bs-theme-group-label">Body ({breakpoint})</div>
        <div className="bs-theme-grid-2">
          <label className="bs-theme-mini-field">
            <span>Font Size</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="16px"
              value={resolveBpValue(theme.breakpoints, breakpoint, 'bodySize') ?? ''}
              onChange={(e) => updateBreakpoint({ bodySize: e.target.value })}
            />
          </label>
          <label className="bs-theme-mini-field">
            <span>Line Height</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="1.65"
              value={resolveBpValue(theme.breakpoints, breakpoint, 'bodyLineHeight') ?? ''}
              onChange={(e) => updateBreakpoint({ bodyLineHeight: e.target.value })}
            />
          </label>
        </div>
        <div className="bs-theme-grid-2" style={{ marginTop: 6 }}>
          <label className="bs-theme-mini-field">
            <span>Letter Spacing</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="0px"
              value={resolveBpValue(theme.breakpoints, breakpoint, 'letterSpacing') ?? ''}
              onChange={(e) => updateBreakpoint({ letterSpacing: e.target.value })}
            />
          </label>
        </div>

        <div className="bs-theme-group-label">Heading Elements ({breakpoint})</div>
        <div className="bs-theme-heading-tabs" role="tablist" aria-label="Heading level">
          {HEADING_LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              role="tab"
              aria-selected={activeHeading === lvl}
              className={`bs-theme-h-tab ${activeHeading === lvl ? 'is-active' : ''}`}
              onClick={() => setActiveHeading(lvl)}
            >
              {lvl.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="bs-theme-grid-2">
          <label className="bs-theme-mini-field">
            <span>{activeHeading.toUpperCase()} Size</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="auto"
              value={resolvedHeading.fontSize ?? ''}
              onChange={(e) => updateHeading(activeHeading, 'fontSize', e.target.value)}
            />
          </label>
          <label className="bs-theme-mini-field">
            <span>Line Height</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="1.2"
              value={resolvedHeading.lineHeight ?? ''}
              onChange={(e) => updateHeading(activeHeading, 'lineHeight', e.target.value)}
            />
          </label>
        </div>
        <div className="bs-theme-grid-2" style={{ marginTop: 6 }}>
          <label className="bs-theme-mini-field">
            <span>Letter Spacing</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="0px"
              value={resolvedHeading.letterSpacing ?? ''}
              onChange={(e) => updateHeading(activeHeading, 'letterSpacing', e.target.value)}
            />
          </label>
          <div className="bs-theme-mini-field">
            <span>Weight</span>
            <BrxSelect
              value={resolvedHeading.fontWeight ?? ''}
              options={WEIGHT_OPTIONS}
              ariaLabel={`${activeHeading.toUpperCase()} font weight`}
              onChange={(v) => updateHeading(activeHeading, 'fontWeight', v)}
            />
          </div>
        </div>
      </ThemeSection>

      {/* Breakpoint-Aware Layout & Spacing */}
      <ThemeSection title="Layout & Spacing" badge={breakpoint}>
        <div className="bs-theme-grid-2">
          <label className="bs-theme-mini-field">
            <span>Site Max Width</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="1200px"
              value={resolveBpValue(theme.breakpoints, breakpoint, 'siteWidth') ?? ''}
              onChange={(e) => updateBreakpoint({ siteWidth: e.target.value })}
            />
          </label>
          <label className="bs-theme-mini-field">
            <span>Element Gap</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="16px"
              value={resolveBpValue(theme.breakpoints, breakpoint, 'elementGap') ?? ''}
              onChange={(e) => updateBreakpoint({ elementGap: e.target.value })}
            />
          </label>
          <label className="bs-theme-mini-field">
            <span>Section Pad Y</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="48px"
              value={resolveBpValue(theme.breakpoints, breakpoint, 'sectionPaddingY') ?? ''}
              onChange={(e) => updateBreakpoint({ sectionPaddingY: e.target.value })}
            />
          </label>
          <label className="bs-theme-mini-field">
            <span>Section Pad X</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="24px"
              value={resolveBpValue(theme.breakpoints, breakpoint, 'sectionPaddingX') ?? ''}
              onChange={(e) => updateBreakpoint({ sectionPaddingX: e.target.value })}
            />
          </label>
        </div>
      </ThemeSection>

      {/* Shapes & Surfaces */}
      <ThemeSection title="Shapes & Surfaces">
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Button Radius</span>
          <div className="bs-theme-chip-row">
            {RADIUS_PRESETS.map((r) => (
              <button
                key={r}
                type="button"
                className={`bs-theme-chip ${theme.shapes?.buttonRadius === r ? 'is-active' : ''}`}
                onClick={() => updateShape('buttonRadius', r)}
              >
                {r === '999px' ? 'Pill' : r}
              </button>
            ))}
          </div>
        </div>
        <div className="bs-theme-grid-2">
          <label className="bs-theme-mini-field">
            <span>Card Radius</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="10px"
              value={theme.shapes?.cardRadius ?? ''}
              onChange={(e) => updateShape('cardRadius', e.target.value)}
            />
          </label>
          <label className="bs-theme-mini-field">
            <span>Image Radius</span>
            <input
              type="text"
              className="bs-theme-input"
              placeholder="10px"
              value={theme.shapes?.imageRadius ?? ''}
              onChange={(e) => updateShape('imageRadius', e.target.value)}
            />
          </label>
        </div>
        <div className="bs-theme-field" style={{ marginTop: 6 }}>
          <span className="bs-theme-field__label">Card Shadow</span>
          <BrxSelect
            value={theme.shapes?.cardShadow ?? ''}
            options={SHADOW_OPTIONS}
            ariaLabel="Card shadow"
            onChange={(v) => updateShape('cardShadow', v)}
          />
        </div>
      </ThemeSection>

      {/* Import / Export Theme JSON */}
      <ThemeSection title="Export / Import JSON">
        <div className="bs-theme-actions-row">
          <button type="button" className="bs-theme-action-btn" onClick={handleCopyJson}>
            {copied ? <Check size={11} /> : <Copy size={11} />}
            {copied ? 'Copied!' : 'Copy Theme'}
          </button>
          <button
            type="button"
            className="bs-theme-action-btn"
            onClick={() => setImportOpen((v) => !v)}
          >
            {importOpen ? <Upload size={11} /> : <Download size={11} />}
            Import JSON
          </button>
        </div>
        {importOpen ? (
          <div className="bs-theme-import-box">
            <textarea
              className="bs-theme-textarea"
              rows={4}
              placeholder="Paste theme JSON here..."
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            {importError ? <p className="bs-theme-error">{importError}</p> : null}
            <button
              type="button"
              className="bs-theme-action-btn bs-theme-action-btn--primary"
              onClick={handleImportJson}
            >
              Apply Theme JSON
            </button>
          </div>
        ) : null}
      </ThemeSection>
    </div>
  );
}

export const themePlugin: Plugin = {
  name: 'theme',
  label: 'Theme',
  icon: <Palette size={13} />,
  render: ThemePluginPanel,
};
