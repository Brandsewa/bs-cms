import { useCallback, useMemo, useState } from 'react';
import { usePuck, type Plugin } from '@puckeditor/core';
import {
  BrxSelect,
  extractPageTheme,
  type FooterSettings,
  type HeaderSettings,
  type HeaderStripSettings,
  type PageThemeSettings,
} from '@bs/page-builder';
import { ChevronDown, LayoutTemplate, RotateCcw } from 'lucide-react';

function SectionBlock({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bs-theme-section">
      <button
        type="button"
        className="bs-theme-section__trigger"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="bs-theme-section__title">{title}</span>
        <ChevronDown
          size={13}
          className={`bs-theme-section__chevron ${open ? 'is-open' : ''}`}
        />
      </button>
      {open ? <div className="bs-theme-section__body">{children}</div> : null}
    </div>
  );
}

function ColorRow({
  label,
  value,
  placeholder = 'auto',
  onChange,
}: {
  label: string;
  value?: string;
  placeholder?: string;
  onChange: (val: string) => void;
}) {
  const swatchHex = /^#[0-9a-fA-F]{6}$/.test(value ?? '') ? (value as string) : '#1e3d2b';
  return (
    <div className="bs-theme-field">
      <span className="bs-theme-field__label">{label}</span>
      <div className="bs-theme-color-input">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={swatchHex}
          onChange={(e) => onChange(e.target.value)}
          className="bs-theme-swatch"
        />
        <input
          type="text"
          aria-label={`${label} value`}
          value={value ?? ''}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="bs-theme-input bs-theme-input--mono"
        />
      </div>
    </div>
  );
}

export function HeaderFooterPluginPanel() {
  const { appState, dispatch } = usePuck();

  const theme = useMemo<PageThemeSettings>(
    () => extractPageTheme(appState.data) ?? {},
    [appState.data],
  );
  const header = theme.header ?? {};
  const strip = header.strip ?? {};
  const footer = theme.footer ?? {};

  const commitTheme = useCallback(
    (nextTheme: PageThemeSettings) => {
      const prevRoot = (appState.data.root ?? {}) as Record<string, unknown>;
      const prevProps = (prevRoot.props ?? {}) as Record<string, unknown>;
      const nextProps: Record<string, unknown> = {
        ...prevProps,
        theme: nextTheme,
      };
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

  const updateHeader = (patch: Partial<HeaderSettings>) => {
    commitTheme({
      ...theme,
      header: {
        ...header,
        ...patch,
      },
    });
  };

  const updateStrip = (patch: Partial<HeaderStripSettings>) => {
    commitTheme({
      ...theme,
      header: {
        ...header,
        strip: {
          ...strip,
          ...patch,
        },
      },
    });
  };

  const updateFooter = (patch: Partial<FooterSettings>) => {
    commitTheme({
      ...theme,
      footer: {
        ...footer,
        ...patch,
      },
    });
  };

  const resetAll = () => {
    const next = { ...theme };
    delete next.header;
    delete next.footer;
    commitTheme(next);
  };

  return (
    <div className="bs-theme-panel" data-testid="header-footer-plugin-panel">
      <div className="bs-theme-panel__header">
        <div className="bs-theme-panel__title">
          <LayoutTemplate size={14} />
          <span>Header &amp; Footer</span>
        </div>
        <button
          type="button"
          className="bs-theme-icon-btn"
          title="Reset Header & Footer overrides"
          aria-label="Reset Header & Footer overrides"
          onClick={resetAll}
        >
          <RotateCcw size={12} />
        </button>
      </div>

      {/* HEADER STRIP */}
      <SectionBlock title="Header Strip" defaultOpen>
        <label className="bs-theme-field" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
          <span className="bs-theme-field__label">Enable header strip</span>
          <input
            type="checkbox"
            checked={Boolean(strip.enabled)}
            onChange={(e) => updateStrip({ enabled: e.target.checked })}
          />
        </label>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Announcement text</span>
          <input
            type="text"
            className="bs-theme-input"
            value={strip.text ?? ''}
            placeholder="Free shipping on orders over $50"
            onChange={(e) => updateStrip({ text: e.target.value })}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Link text (optional)</span>
          <input
            type="text"
            className="bs-theme-input"
            value={strip.linkText ?? ''}
            placeholder="Learn more"
            onChange={(e) => updateStrip({ linkText: e.target.value })}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Link URL</span>
          <input
            type="text"
            className="bs-theme-input"
            value={strip.linkUrl ?? ''}
            placeholder="/offers"
            onChange={(e) => updateStrip({ linkUrl: e.target.value })}
          />
        </div>
        <ColorRow
          label="Background"
          value={strip.backgroundColor}
          placeholder="#1e3d2b"
          onChange={(val) => updateStrip({ backgroundColor: val })}
        />
        <ColorRow
          label="Text color"
          value={strip.textColor}
          placeholder="#ffffff"
          onChange={(val) => updateStrip({ textColor: val })}
        />
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Vertical padding</span>
          <input
            type="text"
            className="bs-theme-input"
            value={strip.paddingY ?? ''}
            placeholder="8px"
            onChange={(e) => updateStrip({ paddingY: e.target.value })}
          />
        </div>
      </SectionBlock>

      {/* HEADER SETTINGS */}
      <SectionBlock title="Header Settings" defaultOpen>
        <label className="bs-theme-field" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
          <span className="bs-theme-field__label">Sticky header</span>
          <input
            type="checkbox"
            checked={header.sticky !== false}
            onChange={(e) => updateHeader({ sticky: e.target.checked })}
          />
        </label>
        <ColorRow
          label="Background"
          value={header.backgroundColor}
          placeholder="#fdfcf8"
          onChange={(val) => updateHeader({ backgroundColor: val })}
        />
        <ColorRow
          label="Text & links"
          value={header.textColor}
          placeholder="#20301f"
          onChange={(val) => updateHeader({ textColor: val })}
        />
        <ColorRow
          label="Border color"
          value={header.borderColor}
          placeholder="#e3dfd2"
          onChange={(val) => updateHeader({ borderColor: val })}
        />
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Max width</span>
          <input
            type="text"
            className="bs-theme-input"
            value={header.maxWidth ?? ''}
            placeholder="1380px"
            onChange={(e) => updateHeader({ maxWidth: e.target.value })}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Vertical padding</span>
          <input
            type="text"
            className="bs-theme-input"
            value={header.paddingY ?? ''}
            placeholder="16px"
            onChange={(e) => updateHeader({ paddingY: e.target.value })}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">CTA Button label</span>
          <input
            type="text"
            className="bs-theme-input"
            value={header.ctaLabel ?? ''}
            placeholder="Get Started"
            onChange={(e) => updateHeader({ ctaLabel: e.target.value })}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">CTA Button URL</span>
          <input
            type="text"
            className="bs-theme-input"
            value={header.ctaUrl ?? ''}
            placeholder="/contact"
            onChange={(e) => updateHeader({ ctaUrl: e.target.value })}
          />
        </div>
      </SectionBlock>

      {/* FOOTER SETTINGS */}
      <SectionBlock title="Footer Settings">
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Layout columns</span>
          <BrxSelect
            value={String(footer.columns ?? 3)}
            ariaLabel="Footer columns"
            options={[
              { label: '2 Columns', value: '2' },
              { label: '3 Columns', value: '3' },
              { label: '4 Columns', value: '4' },
            ]}
            onChange={(val) => updateFooter({ columns: Number(val) as 2 | 3 | 4 })}
          />
        </div>
        <label className="bs-theme-field" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
          <span className="bs-theme-field__label">Show brand block</span>
          <input
            type="checkbox"
            checked={footer.showBrand !== false}
            onChange={(e) => updateFooter({ showBrand: e.target.checked })}
          />
        </label>
        <ColorRow
          label="Background"
          value={footer.backgroundColor}
          placeholder="#fdfcf8"
          onChange={(val) => updateFooter({ backgroundColor: val })}
        />
        <ColorRow
          label="Text color"
          value={footer.textColor}
          placeholder="#4a5a4e"
          onChange={(val) => updateFooter({ textColor: val })}
        />
        <ColorRow
          label="Heading color"
          value={footer.headingColor}
          placeholder="#1c2a22"
          onChange={(val) => updateFooter({ headingColor: val })}
        />
        <ColorRow
          label="Link color"
          value={footer.linkColor}
          placeholder="#4a5a4e"
          onChange={(val) => updateFooter({ linkColor: val })}
        />
        <ColorRow
          label="Link hover"
          value={footer.linkHoverColor}
          placeholder="#1e3d2b"
          onChange={(val) => updateFooter({ linkHoverColor: val })}
        />
        <ColorRow
          label="Border color"
          value={footer.borderColor}
          placeholder="#e3dfd2"
          onChange={(val) => updateFooter({ borderColor: val })}
        />
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Max width</span>
          <input
            type="text"
            className="bs-theme-input"
            value={footer.maxWidth ?? ''}
            placeholder="1380px"
            onChange={(e) => updateFooter({ maxWidth: e.target.value })}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Vertical padding</span>
          <input
            type="text"
            className="bs-theme-input"
            value={footer.paddingY ?? ''}
            placeholder="48px"
            onChange={(e) => updateFooter({ paddingY: e.target.value })}
          />
        </div>
        <div className="bs-theme-field">
          <span className="bs-theme-field__label">Copyright text</span>
          <input
            type="text"
            className="bs-theme-input"
            value={footer.copyrightText ?? ''}
            placeholder="© 2026 Your Site. All rights reserved."
            onChange={(e) => updateFooter({ copyrightText: e.target.value })}
          />
        </div>
      </SectionBlock>
    </div>
  );
}

export const headerFooterPlugin: Plugin = {
  name: 'header-footer',
  label: 'Header',
  icon: <LayoutTemplate size={14} />,
  render: HeaderFooterPluginPanel,
};
