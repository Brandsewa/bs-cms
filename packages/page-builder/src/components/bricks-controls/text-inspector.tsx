import { useState } from 'react';
import type { TextSettings, SpacingValue } from '../text.js';
import { BrxSelect } from './brx-select.js';
import {
  applyResponsivePatch,
  clearResponsiveKeys,
  hasResponsiveOverride,
  resolveEffectiveSettings,
} from '../../responsive.js';
import { ResponsiveBreakpointBar, useResponsiveBreakpoint } from './responsive-context.js';

interface BricksTextInspectorProps {
  value?: TextSettings;
  onChange: (value: TextSettings) => void;
  readOnly?: boolean;
  /** Headings don't offer text-only options such as words limit / read-more suffix (review P2-4). */
  kind?: 'text' | 'heading';
}

const FONT_FAMILIES = [
  { label: 'Default (Inherit)', value: '' },
  { label: 'DM Sans', value: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: 'Fira Sans', value: "'Fira Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: 'Inter', value: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif' },
  { label: 'Playfair Display', value: '"Playfair Display", Georgia, serif' },
  { label: 'Sans-Serif (System)', value: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif' },
  { label: 'Serif (Editorial)', value: 'Georgia, Cambria, "Times New Roman", Times, serif' },
  { label: 'Monospace (Code)', value: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { label: 'Geist Sans', value: '"Geist Variable", "Geist", -apple-system, BlinkMacSystemFont, sans-serif' },
];

const COLOR_SWATCHES = [
  '#000000',
  '#ffffff',
  '#1e3d2b', // Brand deep green
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ef4444', // Red
  '#6b7280', // Gray
];

export function BricksTextInspector({
  value = {} as TextSettings,
  onChange,
  readOnly = false,
  kind = 'text',
}: BricksTextInspectorProps) {
  const [activeTab, setActiveTab] = useState<'content' | 'style'>('content');
  const [openGroup, setOpenGroup] = useState<string>('layout');
  const [breakpoint, setBreakpoint] = useResponsiveBreakpoint();

  // Link toggles for 4-side spacing
  const [marginLinked, setMarginLinked] = useState<boolean>(true);
  const [paddingLinked, setPaddingLinked] = useState<boolean>(true);

  const eff = resolveEffectiveSettings(value as Record<string, unknown>, breakpoint) as TextSettings;

  const update = (patch: Partial<TextSettings>) => {
    if (readOnly) return;
    if (activeTab === 'style') {
      onChange(applyResponsivePatch(value as Record<string, unknown>, breakpoint, patch) as TextSettings);
    } else {
      onChange({
        ...value,
        ...patch,
      });
    }
  };

  const updateSpacing = (type: 'margin' | 'padding', side: 'top' | 'right' | 'bottom' | 'left', val: string, linked: boolean) => {
    if (readOnly) return;
    const current = eff[type] || { top: '', right: '', bottom: '', left: '', unit: 'px' };
    let next: SpacingValue;
    if (linked) {
      next = {
        top: val,
        right: val,
        bottom: val,
        left: val,
        unit: current.unit || 'px',
      };
    } else {
      next = {
        ...current,
        [side]: val,
      };
    }
    update({ [type]: next });
  };

  const toggleGroup = (group: string) => {
    setOpenGroup(openGroup === group ? '' : group);
  };

  const margin = eff.margin || { top: '', right: '', bottom: '', left: '', unit: 'px' };
  const padding = eff.padding || { top: '', right: '', bottom: '', left: '', unit: 'px' };

  return (
    <div className="brx-inspector">
      {/* Top Main Tabs: Content & Style */}
      <div className="brx-tab-nav" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'content'}
          className={`brx-tab-btn ${activeTab === 'content' ? 'active' : ''}`}
          onClick={() => setActiveTab('content')}
        >
          <svg className="brx-tab-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
            <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
          </svg>
          Content
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'style'}
          className={`brx-tab-btn ${activeTab === 'style' ? 'active' : ''}`}
          onClick={() => setActiveTab('style')}
        >
          <svg className="brx-tab-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
            <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v11a3 3 0 106 0V4a2 2 0 00-2-2H4zm1 14a1 1 0 100-2 1 1 0 000 2zm5-1.757l4.9-4.9a2 2 0 000-2.828L13.485 5.1a2 2 0 00-2.828 0L10 5.757v8.486zM16 18H9.071l6-6H16a2 2 0 012 2v2a2 2 0 01-2 2z" clipRule="evenodd" />
          </svg>
          Style
        </button>
      </div>

      {/* CONTENT TAB */}
      {activeTab === 'content' && (
        <div className="brx-tab-content">
          {/* Text Content */}
          <div className="brx-control-field">
            <div className="brx-control-header">
              <label className="brx-label">Text Content</label>
              <span className="brx-meta-hint">{(value.text || '').length} chars</span>
            </div>
            <textarea
              className="brx-textarea"
              rows={4}
              value={value.text ?? ''}
              placeholder="Here goes your text... You can also write standard HTML tags."
              disabled={readOnly}
              onChange={(e) => update({ text: e.target.value })}
            />
          </div>

          {/* HTML Tag */}
          <div className="brx-control-field">
            <label className="brx-label">HTML Tag</label>
            <div className="brx-tag-grid">
              {(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'span', 'blockquote'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`brx-tag-pill ${(value.tag || 'p') === t ? 'active' : ''}`}
                  disabled={readOnly}
                  onClick={() => update({ tag: t })}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Link Setting */}
          <div className="brx-control-field">
            <label className="brx-label">Link To (URL)</label>
            <input
              type="text"
              className="brx-input"
              value={value.link ?? ''}
              placeholder="https://example.com or /about"
              disabled={readOnly}
              onChange={(e) => update({ link: e.target.value })}
            />
            {value.link && (
              <label className="brx-checkbox-label">
                <input
                  type="checkbox"
                  checked={value.linkTarget === '_blank'}
                  disabled={readOnly}
                  onChange={(e) => update({ linkTarget: e.target.checked ? '_blank' : '_self' })}
                />
                <span>Open in new window (_blank)</span>
              </label>
            )}
          </div>

          {/* Words Limit & Read More (text only, not headings) */}
          {kind !== 'heading' && (
          <div className="brx-control-field">
            <div className="brx-grid-2">
              <div>
                <label className="brx-label">Words Limit</label>
                <input
                  type="number"
                  min="0"
                  className="brx-input"
                  value={value.wordsLimit ?? ''}
                  placeholder="Unlimited"
                  disabled={readOnly}
                  onChange={(e) => update({ wordsLimit: e.target.value ? parseInt(e.target.value, 10) : undefined })}
                />
              </div>
              <div>
                <label className="brx-label">Read More Suffix</label>
                <input
                  type="text"
                  className="brx-input"
                  value={value.readMore ?? ''}
                  placeholder="... or Read more"
                  disabled={readOnly}
                  onChange={(e) => update({ readMore: e.target.value })}
                />
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {/* STYLE TAB */}
      {activeTab === 'style' && (
        <div className="brx-tab-content">
          <ResponsiveBreakpointBar
            breakpoint={breakpoint}
            onChange={setBreakpoint}
            hasTabletOverrides={hasResponsiveOverride(value as Record<string, unknown>, 'tablet')}
            hasMobileOverrides={hasResponsiveOverride(value as Record<string, unknown>, 'mobile')}
            onResetBreakpoint={() => onChange(clearResponsiveKeys(value as Record<string, unknown>, breakpoint) as never)}
            readOnly={readOnly}
          />
          {/* GROUP: LAYOUT */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'layout' ? 'open' : ''}`}
              onClick={() => toggleGroup('layout')}
            >
              <div className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                </svg>
                <span>Layout & Spacing</span>
              </div>
              <svg className={`brx-chevron ${openGroup === 'layout' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'layout' && (
              <div className="brx-accordion-body">
                {/* MARGIN BOX */}
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <span className="brx-sublabel">Margin</span>
                    <div className="brx-subgroup-actions">
                      <button
                        type="button"
                        className={`brx-link-btn ${marginLinked ? 'active' : ''}`}
                        title={marginLinked ? 'Unlink sides' : 'Link all sides'}
                        onClick={() => setMarginLinked(!marginLinked)}
                      >
                        🔗
                      </button>
                      <BrxSelect
                        className="brx-unit-select"
                        value={margin.unit || 'px'}
                        disabled={readOnly}
                        ariaLabel="Margin Unit"
                        options={[
                          { value: 'px', label: 'px' },
                          { value: 'rem', label: 'rem' },
                          { value: 'em', label: 'em' },
                          { value: '%', label: '%' },
                        ]}
                        onChange={(val) => update({ margin: { ...margin, unit: val } })}
                      />
                    </div>
                  </div>
                  <div className="brx-box-model">
                    <div className="brx-box-top">
                      <input
                        type="text"
                        placeholder="top"
                        value={margin.top || ''}
                        onChange={(e) => updateSpacing('margin', 'top', e.target.value, marginLinked)}
                      />
                    </div>
                    <div className="brx-box-middle">
                      <input
                        type="text"
                        placeholder="left"
                        value={margin.left || ''}
                        onChange={(e) => updateSpacing('margin', 'left', e.target.value, marginLinked)}
                      />
                      <span className="brx-box-center-label">Margin</span>
                      <input
                        type="text"
                        placeholder="right"
                        value={margin.right || ''}
                        onChange={(e) => updateSpacing('margin', 'right', e.target.value, marginLinked)}
                      />
                    </div>
                    <div className="brx-box-bottom">
                      <input
                        type="text"
                        placeholder="bottom"
                        value={margin.bottom || ''}
                        onChange={(e) => updateSpacing('margin', 'bottom', e.target.value, marginLinked)}
                      />
                    </div>
                  </div>
                </div>

                {/* PADDING BOX */}
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <span className="brx-sublabel">Padding</span>
                    <div className="brx-subgroup-actions">
                      <button
                        type="button"
                        className={`brx-link-btn ${paddingLinked ? 'active' : ''}`}
                        title={paddingLinked ? 'Unlink sides' : 'Link all sides'}
                        onClick={() => setPaddingLinked(!paddingLinked)}
                      >
                        🔗
                      </button>
                      <BrxSelect
                        className="brx-unit-select"
                        value={padding.unit || 'px'}
                        disabled={readOnly}
                        ariaLabel="Padding Unit"
                        options={[
                          { value: 'px', label: 'px' },
                          { value: 'rem', label: 'rem' },
                          { value: 'em', label: 'em' },
                          { value: '%', label: '%' },
                        ]}
                        onChange={(val) => update({ padding: { ...padding, unit: val } })}
                      />
                    </div>
                  </div>
                  <div className="brx-box-model brx-padding-box">
                    <div className="brx-box-top">
                      <input
                        type="text"
                        placeholder="top"
                        value={padding.top || ''}
                        onChange={(e) => updateSpacing('padding', 'top', e.target.value, paddingLinked)}
                      />
                    </div>
                    <div className="brx-box-middle">
                      <input
                        type="text"
                        placeholder="left"
                        value={padding.left || ''}
                        onChange={(e) => updateSpacing('padding', 'left', e.target.value, paddingLinked)}
                      />
                      <span className="brx-box-center-label">Padding</span>
                      <input
                        type="text"
                        placeholder="right"
                        value={padding.right || ''}
                        onChange={(e) => updateSpacing('padding', 'right', e.target.value, paddingLinked)}
                      />
                    </div>
                    <div className="brx-box-bottom">
                      <input
                        type="text"
                        placeholder="bottom"
                        value={padding.bottom || ''}
                        onChange={(e) => updateSpacing('padding', 'bottom', e.target.value, paddingLinked)}
                      />
                    </div>
                  </div>
                </div>

                {/* SIZING */}
                <div className="brx-subgroup">
                  <span className="brx-sublabel">Sizing</span>
                  <div className="brx-grid-2">
                    <div>
                      <label className="brx-mini-label">Width</label>
                      <input
                        type="text"
                        className="brx-input"
                        placeholder="e.g. 100%, 300px"
                        value={eff.width || ''}
                        onChange={(e) => update({ width: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="brx-mini-label">Max Width</label>
                      <input
                        type="text"
                        className="brx-input"
                        placeholder="e.g. 64rem, 800px"
                        value={eff.maxWidth || ''}
                        onChange={(e) => update({ maxWidth: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* POSITION */}
                <div className="brx-subgroup">
                  <span className="brx-sublabel">Positioning</span>
                  <div className="brx-grid-2">
                    <div>
                      <label className="brx-mini-label">Position</label>
                      <BrxSelect
                        value={eff.position || 'static'}
                        disabled={readOnly}
                        ariaLabel="Position"
                        options={[
                          { value: 'static', label: 'Static' },
                          { value: 'relative', label: 'Relative' },
                          { value: 'absolute', label: 'Absolute' },
                          { value: 'sticky', label: 'Sticky' },
                        ]}
                        onChange={(val) => update({ position: val as TextSettings['position'] })}
                      />
                    </div>
                    <div>
                      <label className="brx-mini-label">Z-Index</label>
                      <input
                        type="number"
                        className="brx-input"
                        placeholder="auto"
                        value={eff.zIndex ?? ''}
                        onChange={(e) => update({ zIndex: e.target.value ? parseInt(e.target.value, 10) : undefined })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* GROUP: TYPOGRAPHY */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'typography' ? 'open' : ''}`}
              onClick={() => toggleGroup('typography')}
            >
              <div className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                </svg>
                <span>Typography</span>
              </div>
              <svg className={`brx-chevron ${openGroup === 'typography' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'typography' && (
              <div className="brx-accordion-body">
                {/* Color */}
                <div className="brx-subgroup">
                  <label className="brx-mini-label">Text Color</label>
                  <div className="brx-color-row">
                    <input
                      type="color"
                      className="brx-color-picker"
                      value={eff.color || '#1e293b'}
                      onChange={(e) => update({ color: e.target.value })}
                    />
                    <input
                      type="text"
                      className="brx-input brx-color-input"
                      value={eff.color || ''}
                      placeholder="Theme colour"
                      onChange={(e) => update({ color: e.target.value })}
                    />
                  </div>
                  <div className="brx-palette-dots">
                    {COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        className="brx-palette-dot"
                        style={{ backgroundColor: swatch }}
                        title={swatch}
                        onClick={() => update({ color: swatch })}
                      />
                    ))}
                  </div>
                </div>

                {/* Font Family */}
                <div className="brx-subgroup">
                  <label className="brx-mini-label">Font Family</label>
                  <BrxSelect
                    value={eff.fontFamily || ''}
                    disabled={readOnly}
                    ariaLabel="Font Family"
                    options={FONT_FAMILIES}
                    onChange={(val) => update({ fontFamily: val })}
                  />
                </div>

                {/* Font Size */}
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <label className="brx-mini-label">Font Size</label>
                    {/* Unset means the theme decides (e.g. a site H1 is 2.25rem), so don't show a fake 16px. */}
                    <span className="brx-meta-hint">{eff.fontSize || 'Theme default'}</span>
                  </div>
                  <div className="brx-slider-row">
                    <input
                      type="range"
                      min="10"
                      max="72"
                      value={parseInt(eff.fontSize || '16', 10) || 16}
                      onChange={(e) => update({ fontSize: `${e.target.value}px` })}
                    />
                    <input
                      type="text"
                      className="brx-input brx-narrow-input"
                      value={eff.fontSize || ''}
                      placeholder="Theme"
                      onChange={(e) => update({ fontSize: e.target.value })}
                    />
                  </div>
                </div>

                {/* Font Weight */}
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <label className="brx-mini-label">Font Weight</label>
                    <span className="brx-meta-hint">{eff.fontWeight || 'Inherit'}</span>
                  </div>
                  <div className="brx-weight-pills" style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {[
                      { label: '100', val: '100', title: 'Thin (100)' },
                      { label: '200', val: '200', title: 'Extra Light (200)' },
                      { label: '300', val: '300', title: 'Light (300)' },
                      { label: '400', val: '400', title: 'Regular (400)' },
                      { label: '500', val: '500', title: 'Medium (500)' },
                      { label: '600', val: '600', title: 'SemiBold (600)' },
                      { label: '700', val: '700', title: 'Bold (700)' },
                      { label: '800', val: '800', title: 'ExtraBold (800)' },
                      { label: '900', val: '900', title: 'Black (900)' },
                    ].map((w) => (
                      <button
                        key={w.val}
                        type="button"
                        title={w.title}
                        aria-pressed={String(eff.fontWeight ?? '') === w.val}
                        className={`brx-weight-btn ${String(eff.fontWeight ?? '') === w.val ? 'active' : ''}`}
                        onClick={() => update({ fontWeight: w.val })}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text Align */}
                <div className="brx-subgroup">
                  <label className="brx-mini-label">Text Align</label>
                  <div className="brx-segmented-bar">
                    {(['left', 'center', 'right', 'justify'] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        className={`brx-segment-btn ${(eff.textAlign || 'left') === a ? 'active' : ''}`}
                        title={a}
                        onClick={() => update({ textAlign: a })}
                      >
                        {a === 'left' && '⇠ Left'}
                        {a === 'center' && '≡ Center'}
                        {a === 'right' && 'Right ⇢'}
                        {a === 'justify' && '⇥ Justify ⇤'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Line Height & Letter Spacing */}
                <div className="brx-grid-2">
                  <div>
                    <label className="brx-mini-label">Line Height</label>
                    <input
                      type="text"
                      className="brx-input"
                      placeholder="e.g. 1.6, 28px"
                      value={eff.lineHeight || ''}
                      onChange={(e) => update({ lineHeight: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="brx-mini-label">Letter Spacing</label>
                    <input
                      type="text"
                      className="brx-input"
                      placeholder="e.g. 0.02em, 1px"
                      value={eff.letterSpacing || ''}
                      onChange={(e) => update({ letterSpacing: e.target.value })}
                    />
                  </div>
                </div>

                {/* Text Transform & Decoration */}
                <div className="brx-subgroup">
                  <label className="brx-mini-label">Transform & Style</label>
                  <div className="brx-segmented-bar">
                    <button
                      type="button"
                      className={`brx-segment-btn ${!eff.textTransform || eff.textTransform === 'none' ? 'active' : ''}`}
                      onClick={() => update({ textTransform: 'none' })}
                    >
                      None
                    </button>
                    <button
                      type="button"
                      className={`brx-segment-btn ${eff.textTransform === 'uppercase' ? 'active' : ''}`}
                      onClick={() => update({ textTransform: 'uppercase' })}
                    >
                      AA
                    </button>
                    <button
                      type="button"
                      className={`brx-segment-btn ${eff.textTransform === 'lowercase' ? 'active' : ''}`}
                      onClick={() => update({ textTransform: 'lowercase' })}
                    >
                      aa
                    </button>
                    <button
                      type="button"
                      className={`brx-segment-btn ${eff.textTransform === 'capitalize' ? 'active' : ''}`}
                      onClick={() => update({ textTransform: 'capitalize' })}
                    >
                      Aa
                    </button>
                    <button
                      type="button"
                      className={`brx-segment-btn ${eff.fontStyle === 'italic' ? 'active' : ''}`}
                      title="Italic"
                      onClick={() => update({ fontStyle: eff.fontStyle === 'italic' ? 'normal' : 'italic' })}
                    >
                      <em>I</em>
                    </button>
                    <button
                      type="button"
                      className={`brx-segment-btn ${eff.textDecoration === 'underline' ? 'active' : ''}`}
                      title="Underline"
                      onClick={() => update({ textDecoration: eff.textDecoration === 'underline' ? 'none' : 'underline' })}
                    >
                      <u>U</u>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* GROUP: BACKGROUND & BORDER */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'border' ? 'open' : ''}`}
              onClick={() => toggleGroup('border')}
            >
              <div className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V4a2 2 0 00-2-2H4zm0 2h12v12H4V4z" clipRule="evenodd" />
                </svg>
                <span>Background & Border</span>
              </div>
              <svg className={`brx-chevron ${openGroup === 'border' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'border' && (
              <div className="brx-accordion-body">
                {/* Background color */}
                <div className="brx-subgroup">
                  <label className="brx-mini-label">Background Color</label>
                  <div className="brx-color-row">
                    <input
                      type="color"
                      className="brx-color-picker"
                      value={eff.backgroundColor || '#ffffff'}
                      onChange={(e) => update({ backgroundColor: e.target.value })}
                    />
                    <input
                      type="text"
                      className="brx-input brx-color-input"
                      value={eff.backgroundColor || ''}
                      placeholder="transparent"
                      onChange={(e) => update({ backgroundColor: e.target.value })}
                    />
                  </div>
                </div>

                {/* Border width & style */}
                <div className="brx-grid-2">
                  <div>
                    <label className="brx-mini-label">Border Width</label>
                    <input
                      type="text"
                      className="brx-input"
                      placeholder="e.g. 1px"
                      value={eff.borderWidth || ''}
                      onChange={(e) => update({ borderWidth: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="brx-mini-label">Border Style</label>
                    <BrxSelect
                      value={eff.borderStyle || 'none'}
                      disabled={readOnly}
                      ariaLabel="Border Style"
                      options={[
                        { value: 'none', label: 'None' },
                        { value: 'solid', label: 'Solid' },
                        { value: 'dashed', label: 'Dashed' },
                        { value: 'dotted', label: 'Dotted' },
                        { value: 'double', label: 'Double' },
                      ]}
                      onChange={(val) => update({ borderStyle: val as TextSettings['borderStyle'] })}
                    />
                  </div>
                </div>

                {/* Border color & radius */}
                <div className="brx-grid-2">
                  <div>
                    <label className="brx-mini-label">Border Color</label>
                    <input
                      type="text"
                      className="brx-input"
                      placeholder="#e2e8f0"
                      value={eff.borderColor || ''}
                      onChange={(e) => update({ borderColor: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="brx-mini-label">Border Radius</label>
                    <input
                      type="text"
                      className="brx-input"
                      placeholder="e.g. 8px, 9999px"
                      value={eff.borderRadius || ''}
                      onChange={(e) => update({ borderRadius: e.target.value })}
                    />
                  </div>
                </div>

                {/* Box shadow */}
                <div className="brx-subgroup">
                  <label className="brx-mini-label">Box Shadow</label>
                  <BrxSelect
                    value={eff.boxShadow || 'none'}
                    disabled={readOnly}
                    ariaLabel="Box Shadow"
                    options={[
                      { value: 'none', label: 'None' },
                      { value: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px -1px rgba(0, 0, 0, 0.1)', label: 'Subtle' },
                      { value: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)', label: 'Medium' },
                      { value: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)', label: 'Elevated' },
                    ]}
                    onChange={(val) => update({ boxShadow: val })}
                  />
                </div>
              </div>
            )}
          </div>

          {/* GROUP: CSS & ATTRIBUTES */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'css' ? 'open' : ''}`}
              onClick={() => toggleGroup('css')}
            >
              <div className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
                <span>Custom CSS & Classes</span>
              </div>
              <svg className={`brx-chevron ${openGroup === 'css' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'css' && (
              <div className="brx-accordion-body">
                <div className="brx-subgroup">
                  <label className="brx-mini-label">CSS Class(es)</label>
                  <input
                    type="text"
                    className="brx-input"
                    placeholder="custom-lead text-highlight"
                    value={eff.customClass || ''}
                    onChange={(e) => update({ customClass: e.target.value })}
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
