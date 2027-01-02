import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { ActionBar, FieldLabel, Puck, Render, usePuck } from '@puckeditor/core';
import type { Config, Field, SelectField } from '@puckeditor/core';
import {
  BrxSelect,
  MediaPickerProvider,
  ThemePaletteProvider,
  appendSectionToPuckData,
  buildSectionClipboardPayload,
  buildThemePalette,
  cloneSectionSubtree,
  createPuckConfig,
  extractPageTheme,
  generateResponsiveCss,
  insertSectionAfterInPuckData,
  instantiateSectionFromPayload,
  ResponsiveBreakpointProvider,
  sanitizePuckData,
} from '@bs/page-builder';
import type { Breakpoint, PuckData } from '@bs/page-builder';
// Canvas styles for the page components + Puck's own editor chrome.
// `no-external.css` avoids the remote @font @import of puck.css (CSP: style-src).
import '@bs/page-builder/styles.css';
import '@puckeditor/core/no-external.css';
import './puck-theme.css';
import { Button, successToast } from '@bs/ui';
import { ClipboardPaste, Copy, CopyPlus, ImagePlus, Upload } from 'lucide-react';
import { MediaPickerModal, type MediaItem } from '../media/media-picker-modal';
import { contactFormField } from './contact-form-field';
import { CopySectionModal } from './copy-section-modal';
import { saveSectionToClipboard, useSectionClipboard } from './section-clipboard';
import { PuckQuickAdd, describePuckAction, usePuckAnnouncer } from './puck-a11y';
import { SITE_SCOPE_CLASS, useSiteCanvasStyles } from './site-canvas-styles';
import { themePlugin } from './puck-theme-plugin';
import { headerFooterPlugin } from './puck-header-footer-plugin';

const SIDEBAR_LEFT_MIN = 240;
const SIDEBAR_LEFT_MAX = 420;
const SIDEBAR_RIGHT_MIN = 300;
const SIDEBAR_RIGHT_MAX = 520;

interface PublicSitePreview {
  site_name: string;
  tagline?: string;
  branding?: {
    logo_url?: string;
    logo_dark_url?: string;
    logo_alt?: string;
    site_width?: string;
    [key: string]: unknown;
  } | null;
  navigation: Array<{ label: string; url: string }>;
  menus?: {
    footer?: Array<{ label: string; url: string }>;
  };
}

function SiteCanvasChrome({
  site,
  data,
  children,
}: {
  site: PublicSitePreview;
  data: PuckData;
  children: React.ReactNode;
}) {
  const theme = extractPageTheme(data);
  const hdr = theme?.header ?? {};
  const strip = hdr.strip ?? {};
  const ftr = theme?.footer ?? {};
  const year = new Date().getFullYear();

  const navItems = site.navigation.length > 0
    ? site.navigation
    : [
        { label: 'Home', url: '/' },
        { label: 'About', url: '/about' },
        { label: 'Contact', url: '/contact' },
      ];
  const footerLinks = (site.menus?.footer && site.menus.footer.length > 0 ? site.menus.footer : navItems).slice(0, 6);

  const scopeStyle = (
    site.branding?.site_width && typeof site.branding.site_width === 'string'
      ? { ['--site-width' as string]: site.branding.site_width }
      : undefined
  ) as React.CSSProperties | undefined;

  return (
    <div className={SITE_SCOPE_CLASS} style={scopeStyle}>
      {strip.enabled && strip.text ? (
        <div className="bs-header-strip" role="region" aria-label="Announcement">
          <div className="bs-header-strip__inner">
            <span>{strip.text}</span>
            {strip.linkText && strip.linkUrl ? (
              <a
                href={strip.linkUrl}
                className="bs-header-strip__link"
                onClick={(e) => e.preventDefault()}
              >
                {strip.linkText}
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      <header className="bs-site-header" data-testid="editor-global-header">
        <div className="bs-site-header__inner">
          <a href="/" className="bs-site-header__brand" onClick={(e) => e.preventDefault()}>
            {site.branding?.logo_url ? (
              <img src={site.branding.logo_url} alt={site.branding.logo_alt || site.site_name} />
            ) : (
              <span>{site.site_name}</span>
            )}
          </a>
          <ul className="bs-site-header__nav">
            {navItems.map((item, idx) => (
              <li key={idx}>
                <a href={item.url} onClick={(e) => e.preventDefault()}>
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
          {hdr.ctaLabel ? (
            <a
              href={hdr.ctaUrl || '#'}
              className="bs-site-header__cta"
              onClick={(e) => e.preventDefault()}
            >
              {hdr.ctaLabel}
            </a>
          ) : null}
        </div>
      </header>

      <div className="bs-site-canvas-body">{children}</div>

      <footer className="bs-site-footer" data-testid="editor-global-footer">
        <div className="bs-site-footer__grid">
          {ftr.showBrand !== false ? (
            <div className="footer-brand">
              {site.branding?.logo_dark_url || site.branding?.logo_url ? (
                <img
                  className="footer-logo-img"
                  src={site.branding.logo_dark_url || site.branding.logo_url}
                  alt={site.branding.logo_alt || site.site_name}
                />
              ) : (
                <p className="footer-logo">{site.site_name}</p>
              )}
              {site.tagline ? <p className="footer-blurb">{site.tagline}</p> : null}
            </div>
          ) : null}
          <div className="footer-col">
            <p className="footer-h">Quick Links</p>
            <ul>
              {footerLinks.map((item, idx) => (
                <li key={idx}>
                  <a href={item.url} onClick={(e) => e.preventDefault()}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="footer-col">
            <p className="footer-h">Information</p>
            <ul>
              <li>
                <a href="/sitemap.xml" onClick={(e) => e.preventDefault()}>
                  Sitemap
                </a>
              </li>
              <li>
                <a href="/robots.txt" onClick={(e) => e.preventDefault()}>
                  Robots
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <p>{ftr.copyrightText || `© ${year} ${site.site_name}. All rights reserved.`}</p>
          <div className="footer-links">
            <a href="/sitemap.xml" onClick={(e) => e.preventDefault()}>
              Sitemap
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * Lazy chunk module: everything that touches the Puck runtime lives here.
 * Imported only through the `puck-page-editor` wrapper (React.lazy), so
 * posts and other collections never download the page builder.
 */

/** Public media URL for a picked asset (mirrors MediaPickerModal previews). */
function resolveMediaUrl(item: MediaItem): string {
  return item.url || `/api/v1/public/media/${item.id}/file`;
}

interface MediaImageFieldProps {
  value?: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
}

/**
 * Custom Puck field for `ImageBlock.src`: opens the admin media library,
 * shows the current asset with replace/clear actions.
 */
export function MediaImageField({ value, onChange, readOnly }: MediaImageFieldProps) {
  const [open, setOpen] = useState(false);
  const [initialTab, setInitialTab] = useState<'library' | 'upload'>('library');

  const openModal = (tab: 'library' | 'upload') => {
    setInitialTab(tab);
    setOpen(true);
  };

  return (
    <div className="space-y-2">
      {value ? (
        <div className="flex items-start gap-3">
          <img
            src={value}
            alt=""
            className="h-16 w-16 shrink-0 rounded-md border border-border bg-surface-100 object-contain"
          />
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="max-w-[220px] truncate text-[11px] text-muted-foreground">
              {value}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={readOnly}
                onClick={() => openModal('upload')}
              >
                <Upload className="mr-1 h-3 w-3" />
                Upload
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={readOnly}
                onClick={() => openModal('library')}
              >
                Replace
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-destructive hover:text-destructive"
                disabled={readOnly}
                onClick={() => onChange('')}
              >
                Clear
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            disabled={readOnly}
            onClick={() => openModal('upload')}
          >
            <Upload className="mr-1 h-3.5 w-3.5" />
            Upload
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 text-xs"
            disabled={readOnly}
            onClick={() => openModal('library')}
          >
            <ImagePlus className="mr-1 h-3.5 w-3.5" />
            Media library
          </Button>
        </div>
      )}

      <MediaPickerModal
        open={open}
        initialTab={initialTab}
        onClose={() => setOpen(false)}
        title={initialTab === 'upload' ? 'Upload Image' : 'Select Image'}
        onSelect={(item) => onChange(resolveMediaUrl(item))}
      />
    </div>
  );
}

const imageField: Field<string> = {
  type: 'custom',
  label: 'Image',
  render: MediaImageField,
};

/**
 * Replaces Puck's native `<select>` field with the custom dark-themed
 * `BrxSelect` dropdown so every element's select controls share one modern UI.
 */
type PuckSelectFieldOverrideProps = Parameters<
  NonNullable<NonNullable<NonNullable<ComponentProps<typeof Puck>['overrides']>['fieldTypes']>['select']>
>[0];

function PuckModernSelectField({
  field,
  value,
  onChange,
  readOnly,
  name,
}: PuckSelectFieldOverrideProps) {
  const selectField = field.type === 'select' ? (field as SelectField) : undefined;
  const options = useMemo(
    () =>
      (selectField?.options ?? []).map((opt) => ({
        label: opt.label,
        value: String(opt.value),
        rawValue: opt.value,
      })),
    [selectField?.options],
  );

  const currentStr = value === undefined || value === null ? '' : String(value);

  return (
    <FieldLabel el="div" label={field.label || name} readOnly={readOnly}>
      <BrxSelect
        value={currentStr}
        options={options}
        disabled={readOnly}
        ariaLabel={field.label || name}
        onChange={(nextStr) => {
          const match = options.find((o) => o.value === nextStr);
          onChange(match ? match.rawValue : nextStr);
        }}
      />
    </FieldLabel>
  );
}

export interface PuckPageEditorImplProps {
  /** Raw `content` value from the entries API (normalized internally). */
  value: unknown;
  /** Called with sanitized Puck data on every editor change. */
  onChange: (data: PuckData) => void;
  /** No save permission: render a static preview instead of the editor. */
  disabled?: boolean;
  /**
   * Optional replacement for Puck's header bar (full-screen designer toolbar).
   * When omitted the header is hidden entirely (embedded mode: the CMS chrome
   * around the card owns saving).
   */
  header?: () => ReactElement;
  /** Puck canvas height. Defaults to a workable embedded card height. */
  height?: string;
  /** Responsive preview viewport mode. */
  viewport?: Breakpoint;
  /** Called when an inspector breakpoint pill changes the active viewport. */
  onViewportChange?: (viewport: Breakpoint) => void;
  /** Optional editor-only canvas width in pixels (null = fill workspace). */
  canvasWidth?: number | null;
  /** Current page entry ID (excluded from Copy Section target picker). */
  currentEntryId?: string;
}

/**
 * Bricks-style Section actions inside Puck's floating ActionBar:
 * Copy (to persistent clipboard), Paste (insert below from clipboard),
 * and Copy to Page (modal to duplicate, copy to another page, or create a new page).
 */
function SectionCopyActionBarButton({
  onOpenCopy,
}: {
  onOpenCopy: (sectionId: string) => void;
}) {
  const { selectedItem, appState, dispatch } = usePuck();
  const clipboard = useSectionClipboard();

  if (!selectedItem || selectedItem.type !== 'Section') return null;
  const id = (selectedItem.props as { id?: unknown } | undefined)?.id;
  if (typeof id !== 'string' || !id) return null;

  const handleCopy = () => {
    const payload = buildSectionClipboardPayload(appState.data, id);
    if (!payload) return;
    if (saveSectionToClipboard(payload)) {
      successToast('Section copied. Paste it on this page or any other page.');
    }
  };

  const handlePasteAfter = () => {
    if (!clipboard) return;
    const cloned = instantiateSectionFromPayload(clipboard, appState.data);
    const next = insertSectionAfterInPuckData(appState.data, id, cloned);
    const newIndex = next.content.findIndex(
      (item) => (item?.props as { id?: unknown } | undefined)?.id === (cloned.section.props as { id?: unknown }).id,
    );
    dispatch({ type: 'setData', data: next });
    if (newIndex >= 0) {
      dispatch({ type: 'setUi', ui: { itemSelector: { index: newIndex, zone: 'root:default-zone' } } });
    }
    successToast('Section pasted below.');
  };

  return (
    <>
      <ActionBar.Action
        label="Copy section"
        onClick={handleCopy}
      >
        <Copy size={14} />
      </ActionBar.Action>
      {clipboard ? (
        <ActionBar.Action
          label="Paste section below"
          onClick={handlePasteAfter}
        >
          <ClipboardPaste size={14} />
        </ActionBar.Action>
      ) : null}
      <ActionBar.Action
        label="Duplicate or copy section to another page"
        onClick={() => onOpenCopy(id)}
      >
        <CopyPlus size={14} />
      </ActionBar.Action>
    </>
  );
}

/**
 * Helper mounted inside `<Puck>` (via the drawer override) so our Copy Section
 * modal and Paste Section bar can dispatch deep-cloned sections directly into
 * Puck's live app state — including on brand-new empty pages.
 */
function PuckCopySectionBridge({
  sectionId,
  open,
  onClose,
  currentEntryId,
}: {
  sectionId: string | null;
  open: boolean;
  onClose: () => void;
  currentEntryId?: string;
}) {
  const { appState, dispatch } = usePuck();
  const clipboard = useSectionClipboard();

  const handleDuplicateHere = useCallback(
    (id: string) => {
      const cloned = cloneSectionSubtree(appState.data, id);
      if (!cloned) return;
      const next = insertSectionAfterInPuckData(appState.data, id, cloned);
      const newIndex = next.content.findIndex(
        (item) => (item?.props as { id?: unknown } | undefined)?.id === (cloned.section.props as { id?: unknown }).id,
      );
      dispatch({ type: 'setData', data: next });
      if (newIndex >= 0) {
        dispatch({ type: 'setUi', ui: { itemSelector: { index: newIndex, zone: 'root:default-zone' } } });
      }
    },
    [appState.data, dispatch],
  );

  const handlePasteToPage = useCallback(() => {
    if (!clipboard) return;
    const cloned = instantiateSectionFromPayload(clipboard, appState.data);
    const next = appendSectionToPuckData(appState.data, cloned);
    const newIndex = next.content.length - 1;
    dispatch({ type: 'setData', data: next });
    if (newIndex >= 0) {
      dispatch({ type: 'setUi', ui: { itemSelector: { index: newIndex, zone: 'root:default-zone' } } });
    }
    successToast('Section pasted to page.');
  }, [appState.data, clipboard, dispatch]);

  return (
    <>
      {clipboard ? (
        <div
          className="mb-2 flex items-center justify-between gap-2 rounded-md border border-[#2f3b52] bg-[#141a26] px-2.5 py-2 text-xs text-[#d6deeb]"
          data-testid="paste-section-banner"
        >
          <span className="truncate text-[11px] text-[#9aa5b5]">
            Copied{clipboard.sourceTitle ? ` from ${clipboard.sourceTitle}` : ' section'}
          </span>
          <button
            type="button"
            onClick={handlePasteToPage}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-[#2563eb] px-2 py-1 text-[11px] font-medium text-white transition-colors hover:bg-[#1d4ed8]"
          >
            <ClipboardPaste size={12} />
            Paste Section
          </button>
        </div>
      ) : null}
      <CopySectionModal
        open={open}
        onClose={onClose}
        sectionId={sectionId}
        sourceData={appState.data}
        currentEntryId={currentEntryId}
        onDuplicateHere={handleDuplicateHere}
      />
    </>
  );
}

/**
 * The embedded Puck visual editor for page entries. The CMS header Save
 * button is the single save path: Puck's own header/publish chrome is
 * overridden away and every change flows upward via `onChange`.
 */
export function PuckPageEditorImpl({
  value,
  onChange,
  disabled = false,
  header,
  height = 'max(72vh, 540px)',
  viewport: controlledViewport,
  onViewportChange,
  canvasWidth = null,
  currentEntryId,
}: PuckPageEditorImplProps) {
  const [uncontrolledViewport, setUncontrolledViewport] = useState<Breakpoint>('desktop');
  const viewport = controlledViewport ?? uncontrolledViewport;
  const editorRootRef = useRef<HTMLDivElement>(null);

  // Copy Section modal state
  const [copySectionId, setCopySectionId] = useState<string | null>(null);
  const [copyModalOpen, setCopyModalOpen] = useState(false);

  // Clamp saved Puck sidebar widths to sensible min/max bounds on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem('puck-sidebar-widths');
      if (!raw) return;
      const parsed = JSON.parse(raw) as { left?: number; right?: number };
      const next = { ...parsed };
      let changed = false;
      if (typeof parsed.left === 'number') {
        const clamped = Math.min(SIDEBAR_LEFT_MAX, Math.max(SIDEBAR_LEFT_MIN, parsed.left));
        if (clamped !== parsed.left) {
          next.left = clamped;
          changed = true;
        }
      }
      if (typeof parsed.right === 'number') {
        const clamped = Math.min(SIDEBAR_RIGHT_MAX, Math.max(SIDEBAR_RIGHT_MIN, parsed.right));
        if (clamped !== parsed.right) {
          next.right = clamped;
          changed = true;
        }
      }
      if (changed) {
        localStorage.setItem('puck-sidebar-widths', JSON.stringify(next));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Shared media picker modal for inspector controls (e.g. background image upload/selection)
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [mediaModalTitle, setMediaModalTitle] = useState('Select Media Asset');
  const [mediaModalInitialTab, setMediaModalInitialTab] = useState<'library' | 'upload'>('library');
  const mediaCallbackRef = useRef<((url: string) => void) | null>(null);
  const openMediaPicker = useCallback(
    (onSelect: (url: string) => void, options?: { title?: string; initialTab?: 'library' | 'upload' }) => {
      mediaCallbackRef.current = onSelect;
      setMediaModalTitle(options?.title || 'Select Media Asset');
      setMediaModalInitialTab(options?.initialTab || 'library');
      setMediaModalOpen(true);
    },
    [],
  );

  // Load real site metadata so the canvas preview displays global header & footer
  const [sitePreview, setSitePreview] = useState<PublicSitePreview>({
    site_name: 'Site Preview',
    navigation: [],
  });
  useEffect(() => {
    let active = true;
    fetch('/api/v1/public/site', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload || typeof payload !== 'object') return;
        const raw = (payload as { data?: PublicSitePreview }).data ?? (payload as PublicSitePreview);
        if (raw && typeof raw === 'object' && raw.site_name) {
          setSitePreview({
            site_name: String(raw.site_name),
            tagline: raw.tagline ? String(raw.tagline) : undefined,
            branding: raw.branding ?? null,
            navigation: Array.isArray(raw.navigation) ? raw.navigation : [],
            menus: raw.menus,
          });
        }
      })
      .catch(() => {
        // Fallback preview metadata stays active when API is unreachable (e.g. unit tests)
      });
    return () => {
      active = false;
    };
  }, []);

  // Prevent clicking an already-active sidebar plugin tab (Blocks, Outline, Theme, Header)
  // from unexpectedly collapsing the entire left panel in Puck.
  useEffect(() => {
    const root = editorRootRef.current;
    if (!root) return;
    const onCaptureClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const navItem = target.closest('[class*="_NavItem_"]');
      if (!navItem) return;
      const isActive = navItem.className.includes('_NavItem--active_');
      const leftBarHidden = root.querySelector('[class*="_PuckLayout--leftSideBarVisible_"]') === null;
      if (isActive && !leftBarHidden) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    root.addEventListener('click', onCaptureClick, true);
    return () => root.removeEventListener('click', onCaptureClick, true);
  }, []);

  const handleViewportChange = useCallback(
    (next: Breakpoint) => {
      if (onViewportChange) {
        onViewportChange(next);
      } else {
        setUncontrolledViewport(next);
      }
    },
    [onViewportChange],
  );
  // Stable config: the page-builder components with the media-picker image field.
  // `sanitizePuckData` never throws and guarantees the Puck Data contract.
  const data = useMemo(() => sanitizePuckData(value), [value]);
  const [liveData, setLiveData] = useState<PuckData>(data);
  useEffect(() => {
    setLiveData(data);
  }, [data]);
  const liveDataRef = useRef<PuckData>(liveData);
  liveDataRef.current = liveData;
  const sitePreviewRef = useRef<PublicSitePreview>(sitePreview);
  sitePreviewRef.current = sitePreview;

  const config = useMemo<Config>(
    () => {
      const base = createPuckConfig({ imageField });
      const contactForm = base.components.ContactForm!;
      return {
        ...base,
        components: {
          ...base.components,
          // Puck types each component's fields individually; the override only swaps one field's editor.
          ContactForm: { ...contactForm, fields: { ...contactForm.fields, formHandle: contactFormField } } as Config['components'][string],
        },
        // Editor-only wrapper around the page canvas: renders global header/footer preview
        // and scopes the site's stylesheet so fonts, colours, and layout match the live site.
        root: {
          fields: { title: { type: 'text' as const } },
          render: ({ children }: { children: React.ReactNode }) => (
            <SiteCanvasChrome site={sitePreviewRef.current} data={liveDataRef.current}>
              {children}
            </SiteCanvasChrome>
          ),
        },
      };
    },
    [],
  );
  useSiteCanvasStyles();
  const { announce, region: announcer } = usePuckAnnouncer();
  const editorResponsiveCss = useMemo(() => generateResponsiveCss(liveData, 'editor'), [liveData]);
  const mediaResponsiveCss = useMemo(() => generateResponsiveCss(liveData, 'media'), [liveData]);

  useEffect(() => {
    if (disabled) return;
    const styleId = 'bs-editor-responsive-css';
    if (!editorResponsiveCss) {
      document.getElementById(styleId)?.remove();
      return;
    }
    let el = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement('style');
      el.id = styleId;
      el.setAttribute('data-bs-editor-responsive', 'true');
      document.head.appendChild(el);
    }
    el.textContent = editorResponsiveCss;
  }, [disabled, editorResponsiveCss]);

  useEffect(() => {
    return () => {
      document.getElementById('bs-editor-responsive-css')?.remove();
    };
  }, []);

  const handleChange = useCallback(
    (next: PuckData) => {
      const sanitized = sanitizePuckData(next);
      setLiveData(sanitized);
      onChange(sanitized);
    },
    [onChange],
  );

  const plugins = useMemo(() => [themePlugin, headerFooterPlugin], []);

  const themePalette = useMemo(
    () => buildThemePalette(extractPageTheme(liveData), sitePreview.branding ?? null),
    [liveData, sitePreview.branding],
  );

  const editorStyle = useMemo(() => {
    const s: Record<string, string> = {};
    if (canvasWidth && Number.isFinite(canvasWidth) && canvasWidth > 0) {
      s['--bs-canvas-width'] = `${Math.round(canvasWidth)}px`;
    }
    return Object.keys(s).length > 0 ? (s as React.CSSProperties) : undefined;
  }, [canvasWidth]);

  if (disabled) {
    return (
      <div
        className="bs-puck-editor bs-puck-readout rounded-md border border-border bg-white p-4"
        data-testid="puck-page-readout"
      >
        {mediaResponsiveCss ? <style data-bs-responsive="true">{mediaResponsiveCss}</style> : null}
        <Render config={config} data={data} />
      </div>
    );
  }

  return (
    <div
      ref={editorRootRef}
      className="bs-puck-editor rounded-md border border-[#252e40]"
      data-testid="puck-page-editor"
      data-viewport={viewport}
      data-custom-canvas={canvasWidth ? 'true' : undefined}
      style={editorStyle}
    >
      <ThemePaletteProvider palette={themePalette}>
        <MediaPickerProvider openMediaPicker={openMediaPicker}>
          <ResponsiveBreakpointProvider breakpoint={viewport} onBreakpointChange={handleViewportChange}>
            <Puck
              config={config}
              data={data}
              onChange={handleChange}
              plugins={plugins}
              // Plain-language screen-reader announcements for editor actions (review P3-2).
              onAction={(action, appState, prevAppState) => {
                const message = describePuckAction(action, appState.data, prevAppState.data, config);
                if (message) announce(message);
              }}
              // Inline canvas: components render in the host document so the
              // admin theme, page-builder styles and axe scans see the real DOM.
              iframe={{ enabled: false }}
              // Responsive workable height (mobile floor), Puck owns its layout.
              height={height}
              // Embedded mode hides Puck's header (the CMS chrome owns saving);
              // the full-screen designer passes its own toolbar.
              overrides={{
                header: header ?? (() => <></>),
                fieldTypes: {
                  select: PuckModernSelectField,
                },
                // Add "Copy Section" action to Section action bars
                actionBar: ({ children, label, parentAction }) => (
                  <ActionBar label={label}>
                    <ActionBar.Group>
                      {parentAction}
                      {label ? <ActionBar.Label label={label} /> : null}
                    </ActionBar.Group>
                    <ActionBar.Group>
                      {children}
                      {label === 'Section' ? (
                        <SectionCopyActionBarButton
                          onOpenCopy={(sectionId) => {
                            setCopySectionId(sectionId);
                            setCopyModalOpen(true);
                          }}
                        />
                      ) : null}
                    </ActionBar.Group>
                  </ActionBar>
                ),
                // Click/keyboard insertion alongside drag-and-drop (review P3-1).
                drawer: (drawerProps) => (
                  <>
                    <PuckQuickAdd {...drawerProps} />
                    <PuckCopySectionBridge
                      sectionId={copySectionId}
                      open={copyModalOpen}
                      onClose={() => setCopyModalOpen(false)}
                      currentEntryId={currentEntryId}
                    />
                  </>
                ),
              }}
            />
          </ResponsiveBreakpointProvider>
        </MediaPickerProvider>
      </ThemePaletteProvider>
      <MediaPickerModal
        open={mediaModalOpen}
        initialTab={mediaModalInitialTab}
        onClose={() => setMediaModalOpen(false)}
        title={mediaModalTitle}
        onSelect={(item) => {
          mediaCallbackRef.current?.(resolveMediaUrl(item));
          mediaCallbackRef.current = null;
        }}
      />
      {announcer}
    </div>
  );
}

export default PuckPageEditorImpl;
