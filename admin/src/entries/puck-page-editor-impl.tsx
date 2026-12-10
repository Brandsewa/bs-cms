import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { FieldLabel, Puck, Render, outlinePlugin } from '@puckeditor/core';
import type { Config, Field, SelectField } from '@puckeditor/core';
import {
  BrxSelect,
  createPuckConfig,
  generateResponsiveCss,
  ResponsiveBreakpointProvider,
  sanitizePuckData,
} from '@bs/page-builder';
import type { Breakpoint, PuckData } from '@bs/page-builder';
// Canvas styles for the page components + Puck's own editor chrome.
// `no-external.css` avoids the remote @font @import of puck.css (CSP: style-src).
import '@bs/page-builder/styles.css';
import '@puckeditor/core/no-external.css';
import './puck-theme.css';
import { Button } from '@bs/ui';
import { ImagePlus } from 'lucide-react';
import { MediaPickerModal, type MediaItem } from '../media/media-picker-modal';
import { contactFormField } from './contact-form-field';
import { PuckQuickAdd, describePuckAction, usePuckAnnouncer } from './puck-a11y';
import { SITE_SCOPE_CLASS, useSiteCanvasStyles } from './site-canvas-styles';
import { themePlugin } from './puck-theme-plugin';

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

  return (
    <div className="space-y-2">
      {value ? (
        <div className="flex items-start gap-3">
          <img
            src={value}
            alt=""
            className="h-16 w-16 shrink-0 rounded-md border border-border bg-surface-100 object-cover"
          />
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="max-w-[220px] truncate text-[11px] text-muted-foreground">
              {value}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={readOnly}
                onClick={() => setOpen(true)}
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
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          disabled={readOnly}
          onClick={() => setOpen(true)}
        >
          <ImagePlus className="mr-1 h-3.5 w-3.5" />
          Choose from media library
        </Button>
      )}

      <MediaPickerModal
        open={open}
        onClose={() => setOpen(false)}
        title="Select Image"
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
}: PuckPageEditorImplProps) {
  const [uncontrolledViewport, setUncontrolledViewport] = useState<Breakpoint>('desktop');
  const viewport = controlledViewport ?? uncontrolledViewport;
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
  // Stable config: the eight page-builder components with the media-picker
  // image field. `sanitizePuckData` never throws and guarantees the Puck
  // Data contract (root object, id'd content rows, known types only).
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
      // Editor-only wrapper around the page canvas: the site's stylesheet is scoped to it so the
      // canvas uses the live site's fonts, colours and heading sizes (review P2-2).
      root: {
        fields: { title: { type: 'text' as const } },
        render: ({ children }: { children: React.ReactNode }) => <div className={SITE_SCOPE_CLASS}>{children}</div>,
      },
      };
    },
    [],
  );
  useSiteCanvasStyles();
  const { announce, region: announcer } = usePuckAnnouncer();
  const data = useMemo(() => sanitizePuckData(value), [value]);
  const [liveData, setLiveData] = useState<PuckData>(data);
  useEffect(() => {
    setLiveData(data);
  }, [data]);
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

  const plugins = useMemo(() => [themePlugin, outlinePlugin()], []);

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
      className="bs-puck-editor rounded-md border border-[#252e40]"
      data-testid="puck-page-editor"
      data-viewport={viewport}
    >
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
            // Click/keyboard insertion alongside drag-and-drop (review P3-1).
            drawer: PuckQuickAdd,
          }}
        />
      </ResponsiveBreakpointProvider>
      {announcer}
    </div>
  );
}

export default PuckPageEditorImpl;
