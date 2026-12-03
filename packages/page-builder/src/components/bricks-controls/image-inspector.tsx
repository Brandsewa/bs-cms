import { useState } from 'react';
import type { SpacingValue } from '../text.js';
import { BrxSelect } from './brx-select.js';
import {
  applyResponsivePatch,
  clearResponsiveKeys,
  hasResponsiveOverride,
  resolveEffectiveSettings,
  type ResponsiveOverrides,
} from '../../responsive.js';
import { ResponsiveBreakpointBar, useResponsiveBreakpoint } from './responsive-context.js';

export interface ImageSettings {
  // Content Tab
  tag?: 'figure' | 'div';
  alt?: string;
  titleAttr?: string;
  showTitle?: boolean;
  captionType?: 'none' | 'custom';
  caption?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: '' | 'high' | 'low';
  srcSet?: string;
  sizes?: string;
  stretch?: boolean;
  popupOverlay?: string;
  linkType?: 'none' | 'media' | 'url';
  linkUrl?: string;
  linkTarget?: '_self' | '_blank';

  // Style Tab - Sizing & Fit
  aspectRatio?: string;
  objectFit?: '' | 'cover' | 'contain' | 'fill' | 'scale-down' | 'none';
  objectPosition?: string;
  width?: string;
  maxWidth?: string;
  height?: string;

  // Style Tab - Spacing
  margin?: SpacingValue;
  padding?: SpacingValue;

  // Style Tab - Border & Shadow
  borderWidth?: string;
  borderStyle?: 'none' | 'solid' | 'dashed' | 'dotted' | 'double';
  borderColor?: string;
  borderRadius?: string;
  boxShadow?: string;

  // Style Tab - Filters & Custom CSS
  opacity?: string;
  cssFilter?: string;
  customClass?: string;

  // Responsive per-breakpoint overrides (tablet <= 1024px, mobile <= 767px)
  responsive?: ResponsiveOverrides<ImageSettings>;
}

export const defaultImageSettings: ImageSettings = {
  tag: 'figure',
  alt: '',
  captionType: 'none',
  caption: '',
  loading: 'lazy',
  stretch: false,
  linkType: 'none',
  linkUrl: '',
  linkTarget: '_self',
  aspectRatio: '',
  objectFit: 'cover',
  objectPosition: 'center center',
  width: '',
  maxWidth: '100%',
  height: '',
  margin: { top: '0', right: '0', bottom: '16', left: '0', unit: 'px' },
  padding: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  borderStyle: 'none',
  borderRadius: '',
  boxShadow: 'none',
  opacity: '',
  cssFilter: '',
  customClass: '',
};

interface BricksImageInspectorProps {
  value?: ImageSettings;
  onChange: (value: ImageSettings) => void;
  readOnly?: boolean;
}

const SHADOW_PRESETS = [
  { label: 'None', value: 'none' },
  { label: 'Small', value: '0 1px 3px rgba(0,0,0,0.12)' },
  { label: 'Medium', value: '0 4px 12px rgba(0,0,0,0.12)' },
  { label: 'Large', value: '0 12px 28px rgba(0,0,0,0.16)' },
];

export function BricksImageInspector({
  value = {} as ImageSettings,
  onChange,
  readOnly = false,
}: BricksImageInspectorProps) {
  const [activeTab, setActiveTab] = useState<'content' | 'style'>('content');
  const [openGroup, setOpenGroup] = useState<string>('general');
  const [breakpoint, setBreakpoint] = useResponsiveBreakpoint();
  const [marginLinked, setMarginLinked] = useState<boolean>(false);
  const [paddingLinked, setPaddingLinked] = useState<boolean>(true);

  const eff = resolveEffectiveSettings(value as Record<string, unknown>, breakpoint) as ImageSettings;

  const update = (patch: Partial<ImageSettings>) => {
    if (readOnly) return;
    if (activeTab === 'style') {
      onChange(applyResponsivePatch(value as Record<string, unknown>, breakpoint, patch) as ImageSettings);
    } else {
      onChange({ ...value, ...patch });
    }
  };

  const updateSpacing = (
    spaceType: 'margin' | 'padding',
    side: 'top' | 'right' | 'bottom' | 'left',
    val: string,
    linked: boolean
  ) => {
    if (readOnly) return;
    const current = eff[spaceType] || { top: '', right: '', bottom: '', left: '', unit: 'px' };
    const next: SpacingValue = linked
      ? { top: val, right: val, bottom: val, left: val, unit: current.unit || 'px' }
      : { ...current, [side]: val };
    update({ [spaceType]: next });
  };

  const toggleGroup = (g: string) => setOpenGroup((prev) => (prev === g ? '' : g));

  return (
    <div className="brx-inspector">
      <div className="brx-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'content'}
          className={`brx-tab ${activeTab === 'content' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('content')}
        >
          Content
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'style'}
          className={`brx-tab ${activeTab === 'style' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('style')}
        >
          Style
        </button>
      </div>

      {activeTab === 'content' ? (
        <div className="brx-panel">
          <div className="brx-field">
            <label className="brx-label">HTML Tag</label>
            <BrxSelect
              value={value.tag || 'figure'}
              onChange={(v) => update({ tag: v as 'figure' | 'div' })}
              options={[
                { label: 'figure', value: 'figure' },
                { label: 'div', value: 'div' },
              ]}
            />
          </div>

          <div className="brx-field">
            <label className="brx-label">Custom Alt Text</label>
            <input
              type="text"
              className="brx-input"
              value={value.alt ?? ''}
              onChange={(e) => update({ alt: e.target.value })}
              placeholder="Describe the image for SEO & a11y"
            />
          </div>

          <div className="brx-field">
            <label className="brx-label">Caption Type</label>
            <BrxSelect
              value={value.captionType || (value.caption ? 'custom' : 'none')}
              onChange={(v) => update({ captionType: v as 'none' | 'custom' })}
              options={[
                { label: 'No caption', value: 'none' },
                { label: 'Custom caption', value: 'custom' },
              ]}
            />
          </div>

          {(value.captionType === 'custom' || (!!value.caption && value.captionType !== 'none')) && (
            <div className="brx-field">
              <label className="brx-label">Custom Caption</label>
              <input
                type="text"
                className="brx-input"
                value={value.caption ?? ''}
                onChange={(e) => update({ caption: e.target.value })}
                placeholder="Here goes your caption..."
              />
            </div>
          )}

          <div className="brx-row">
            <div className="brx-field">
              <label className="brx-label">Loading</label>
              <BrxSelect
                value={value.loading || 'lazy'}
                onChange={(v) => update({ loading: v as 'lazy' | 'eager' })}
                options={[
                  { label: 'lazy', value: 'lazy' },
                  { label: 'eager', value: 'eager' },
                ]}
              />
            </div>
            <div className="brx-field">
              <label className="brx-label">Fetch Priority</label>
              <BrxSelect
                value={value.fetchPriority || ''}
                onChange={(v) => {
                  const fp = v as '' | 'high' | 'low';
                  update({
                    fetchPriority: fp,
                    ...(fp === 'high' ? { loading: 'eager' } : {}),
                  });
                }}
                options={[
                  { label: 'Default (auto)', value: '' },
                  { label: 'High (LCP hero)', value: 'high' },
                  { label: 'Low (hidden / secondary)', value: 'low' },
                ]}
              />
            </div>
            <div className="brx-field">
              <label className="brx-label">Stretch (100%)</label>
              <input
                type="checkbox"
                checked={!!value.stretch}
                onChange={(e) => update({ stretch: e.target.checked })}
              />
            </div>
          </div>

          <div className="brx-row">
            <div className="brx-field">
              <label className="brx-label">Srcset (optional)</label>
              <input
                type="text"
                className="brx-input"
                value={value.srcSet || ''}
                onChange={(e) => update({ srcSet: e.target.value })}
                placeholder="/img-400.webp 400w, /img-800.webp 800w"
              />
            </div>
            <div className="brx-field">
              <label className="brx-label">Sizes (optional)</label>
              <input
                type="text"
                className="brx-input"
                value={value.sizes || ''}
                onChange={(e) => update({ sizes: e.target.value })}
                placeholder="(max-width: 768px) 100vw, 800px"
              />
            </div>
          </div>

          <div className="brx-row">
            <div className="brx-field">
              <label className="brx-label">Show Title</label>
              <input
                type="checkbox"
                checked={!!value.showTitle}
                onChange={(e) => update({ showTitle: e.target.checked })}
              />
            </div>
            {value.showTitle && (
              <div className="brx-field">
                <label className="brx-label">Title Attribute</label>
                <input
                  type="text"
                  className="brx-input"
                  value={value.titleAttr ?? ''}
                  onChange={(e) => update({ titleAttr: e.target.value })}
                  placeholder="Tooltip title"
                />
              </div>
            )}
          </div>

          <div className="brx-field">
            <label className="brx-label">Link To</label>
            <BrxSelect
              value={value.linkType || 'none'}
              onChange={(v) => update({ linkType: v as 'none' | 'media' | 'url' })}
              options={[
                { label: 'None', value: 'none' },
                { label: 'Media File', value: 'media' },
                { label: 'Custom URL', value: 'url' },
              ]}
            />
          </div>

          {value.linkType === 'url' && (
            <div className="brx-row">
              <div className="brx-field">
                <label className="brx-label">URL</label>
                <input
                  type="text"
                  className="brx-input"
                  value={value.linkUrl ?? ''}
                  onChange={(e) => update({ linkUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div className="brx-field">
                <label className="brx-label">Target</label>
                <BrxSelect
                  value={value.linkTarget || '_self'}
                  onChange={(v) => update({ linkTarget: v as '_self' | '_blank' })}
                  options={[
                    { label: 'Same tab', value: '_self' },
                    { label: 'New tab', value: '_blank' },
                  ]}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="brx-panel">
          <ResponsiveBreakpointBar
            breakpoint={breakpoint}
            onChange={setBreakpoint}
            hasTabletOverrides={hasResponsiveOverride(value as Record<string, unknown>, 'tablet')}
            hasMobileOverrides={hasResponsiveOverride(value as Record<string, unknown>, 'mobile')}
            onResetBreakpoint={() => onChange(clearResponsiveKeys(value as Record<string, unknown>, breakpoint) as ImageSettings)}
            readOnly={readOnly}
          />
          <div className="brx-group">
            <button type="button" className="brx-group-hdr" onClick={() => toggleGroup('general')}>
              <span>Sizing &amp; Fit</span>
              <span>{openGroup === 'general' ? '−' : '+'}</span>
            </button>
            {openGroup === 'general' && (
              <div className="brx-group-body">
                <div className="brx-row">
                  <div className="brx-field">
                    <label className="brx-label">Aspect Ratio</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.aspectRatio ?? ''}
                      onChange={(e) => update({ aspectRatio: e.target.value })}
                      placeholder="16/9, 4/3, 1/1"
                    />
                  </div>
                  <div className="brx-field">
                    <label className="brx-label">Object Fit</label>
                    <BrxSelect
                      value={eff.objectFit ?? 'cover'}
                      onChange={(v) => update({ objectFit: v as ImageSettings['objectFit'] })}
                      options={[
                        { label: 'Default', value: '' },
                        { label: 'cover', value: 'cover' },
                        { label: 'contain', value: 'contain' },
                        { label: 'fill', value: 'fill' },
                        { label: 'scale-down', value: 'scale-down' },
                        { label: 'none', value: 'none' },
                      ]}
                    />
                  </div>
                </div>
                <div className="brx-field">
                  <label className="brx-label">Object Position</label>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.objectPosition ?? ''}
                    onChange={(e) => update({ objectPosition: e.target.value })}
                    placeholder="center center"
                  />
                </div>
                <div className="brx-row">
                  <div className="brx-field">
                    <label className="brx-label">Width</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.width ?? ''}
                      onChange={(e) => update({ width: e.target.value })}
                      placeholder="100% or 480px"
                    />
                  </div>
                  <div className="brx-field">
                    <label className="brx-label">Height</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.height ?? ''}
                      onChange={(e) => update({ height: e.target.value })}
                      placeholder="auto or 320px"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="brx-group">
            <button type="button" className="brx-group-hdr" onClick={() => toggleGroup('spacing')}>
              <span>Spacing (Margin &amp; Padding)</span>
              <span>{openGroup === 'spacing' ? '−' : '+'}</span>
            </button>
            {openGroup === 'spacing' && (
              <div className="brx-group-body">
                {(['margin', 'padding'] as const).map((st) => {
                  const linked = st === 'margin' ? marginLinked : paddingLinked;
                  const setLinked = st === 'margin' ? setMarginLinked : setPaddingLinked;
                  const sp = value[st] || { top: '', right: '', bottom: '', left: '', unit: 'px' };
                  return (
                    <div key={st} className="brx-field">
                      <div className="brx-row" style={{ justifyContent: 'space-between' }}>
                        <label className="brx-label">{st.toUpperCase()}</label>
                        <button type="button" className="brx-link-btn" onClick={() => setLinked(!linked)}>
                          {linked ? 'Linked' : 'Unlinked'}
                        </button>
                      </div>
                      <div className="brx-row">
                        {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                          <input
                            key={side}
                            type="text"
                            className="brx-input"
                            placeholder={(side[0] ?? '').toUpperCase()}
                            value={sp[side] ?? ''}
                            onChange={(e) => updateSpacing(st, side, e.target.value, linked)}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="brx-group">
            <button type="button" className="brx-group-hdr" onClick={() => toggleGroup('border')}>
              <span>Border, Shadow &amp; Filters</span>
              <span>{openGroup === 'border' ? '−' : '+'}</span>
            </button>
            {openGroup === 'border' && (
              <div className="brx-group-body">
                <div className="brx-row">
                  <div className="brx-field">
                    <label className="brx-label">Border Radius</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.borderRadius ?? ''}
                      onChange={(e) => update({ borderRadius: e.target.value })}
                      placeholder="12px or 50%"
                    />
                  </div>
                  <div className="brx-field">
                    <label className="brx-label">Box Shadow</label>
                    <BrxSelect
                      value={eff.boxShadow ?? 'none'}
                      onChange={(v) => update({ boxShadow: v })}
                      options={SHADOW_PRESETS}
                    />
                  </div>
                </div>
                <div className="brx-row">
                  <div className="brx-field">
                    <label className="brx-label">Opacity (0–1)</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.opacity ?? ''}
                      onChange={(e) => update({ opacity: e.target.value })}
                      placeholder="1"
                    />
                  </div>
                  <div className="brx-field">
                    <label className="brx-label">CSS Filter</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.cssFilter ?? ''}
                      onChange={(e) => update({ cssFilter: e.target.value })}
                      placeholder="grayscale(100%)"
                    />
                  </div>
                </div>
                <div className="brx-field">
                  <label className="brx-label">Image Overlay Color</label>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.popupOverlay ?? ''}
                    onChange={(e) => update({ popupOverlay: e.target.value })}
                    placeholder="rgba(0,0,0,0.25)"
                  />
                </div>
                <div className="brx-field">
                  <label className="brx-label">CSS Classes</label>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.customClass ?? ''}
                    onChange={(e) => update({ customClass: e.target.value })}
                    placeholder="custom-image-class"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
