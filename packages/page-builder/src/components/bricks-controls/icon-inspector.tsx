import { useState } from 'react';
import type { IconSettings } from '../icon.js';
import type { SpacingValue } from '../layout-common.js';
import { BrxSelect } from './brx-select.js';
import { IconPicker } from './icon-picker.js';
import {
  applyResponsivePatch,
  clearResponsiveKeys,
  hasResponsiveOverride,
  resolveEffectiveSettings,
} from '../../responsive.js';
import { ResponsiveBreakpointBar, useResponsiveBreakpoint } from './responsive-context.js';

interface BricksIconInspectorProps {
  value?: IconSettings;
  onChange: (value: IconSettings) => void;
  readOnly?: boolean;
}

const COLOR_SWATCHES = [
  '#000000',
  '#ffffff',
  '#1e3d2b', // Brand deep green
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ef4444', // Red
  '#6b7280', // Gray
  '#8b5cf6', // Violet
];

const SHADOW_PRESETS = [
  { label: 'None', value: 'none' },
  { label: 'Small', value: '0 1px 3px rgba(0, 0, 0, 0.1)' },
  { label: 'Medium', value: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)' },
  { label: 'Large', value: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)' },
];

export function BricksIconInspector({
  value = {} as IconSettings,
  onChange,
  readOnly = false,
}: BricksIconInspectorProps) {
  const [activeTab, setActiveTab] = useState<'content' | 'style'>('content');
  const [openGroup, setOpenGroup] = useState<string>('icon');
  const [breakpoint, setBreakpoint] = useResponsiveBreakpoint();

  const [marginLinked, setMarginLinked] = useState<boolean>(true);
  const [paddingLinked, setPaddingLinked] = useState<boolean>(true);

  const eff = resolveEffectiveSettings(value as Record<string, unknown>, breakpoint) as IconSettings;

  const update = (patch: Partial<IconSettings>) => {
    if (readOnly) return;
    if (activeTab === 'style') {
      onChange(applyResponsivePatch(value as Record<string, unknown>, breakpoint, patch) as IconSettings);
    } else {
      onChange({
        ...value,
        ...patch,
      });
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
    update({ [spaceType]: next });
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
            <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v11a3 3 0 106 0V4a2 2 0 00-2-2H4zm1 14a1 1 0 100-2 1 1 0 000 2zm5-1.757l4.9-4.9a2 2 0 000-2.828L13.414 5.1a2 2 0 00-2.828 0L7.5 8.186V14.243z" clipRule="evenodd" />
          </svg>
          Style
        </button>
      </div>

      {/* ----------------- CONTENT TAB ----------------- */}
      {activeTab === 'content' && (
        <div className="brx-tab-content">
          {/* Icon Picker Field */}
          <IconPicker
            value={value.icon || 'star'}
            onChange={(newIcon) => update({ icon: newIcon })}
            label="Icon"
            readOnly={readOnly}
          />

          {/* Link URL */}
          <div className="brx-control-field">
            <div className="brx-control-header">
              <label className="brx-label">Link (Optional)</label>
              <span className="brx-meta-hint">Make icon clickable</span>
            </div>
            <input
              type="text"
              className="brx-input"
              value={value.link || ''}
              onChange={(e) => update({ link: e.target.value })}
              placeholder="https://... or /path"
            />
            {value.link && (
              <label className="brx-checkbox-label">
                <input
                  type="checkbox"
                  checked={value.linkTarget === '_blank'}
                  onChange={(e) =>
                    update({ linkTarget: e.target.checked ? '_blank' : '_self' })
                  }
                />
                Open link in new tab
              </label>
            )}
          </div>

          {/* Custom HTML ID */}
          <div className="brx-control-field">
            <div className="brx-control-header">
              <label className="brx-label">Custom HTML ID</label>
              <span className="brx-meta-hint">Anchor jumps #</span>
            </div>
            <input
              type="text"
              className="brx-input"
              value={value.customId || ''}
              onChange={(e) => update({ customId: e.target.value })}
              placeholder="e.g. feature-icon-1"
            />
          </div>
        </div>
      )}

      {/* ----------------- STYLE TAB ----------------- */}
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
          {/* ACCORDION 1: ICON STYLE */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'icon' ? 'open' : ''}`}
              onClick={() => toggleGroup('icon')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z" clipRule="evenodd" />
                </svg>
                Icon Styling
              </span>
              <svg className={`brx-chevron ${openGroup === 'icon' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'icon' && (
              <div className="brx-accordion-body">
                {/* Size */}
                <div className="brx-control-field">
                  <div className="brx-control-header">
                    <label className="brx-label">Icon Size</label>
                    <span className="brx-meta-hint">{eff.size || 32}px</span>
                  </div>
                  <div className="brx-slider-row">
                    <input
                      type="range"
                      min="12"
                      max="128"
                      step="2"
                      value={parseInt(String(eff.size || '32'), 10) || 32}
                      onChange={(e) => update({ size: `${e.target.value}px` })}
                    />
                    <input
                      type="text"
                      className="brx-input brx-narrow-input"
                      value={eff.size || '32px'}
                      onChange={(e) => update({ size: e.target.value })}
                    />
                  </div>
                  <div className="brx-tag-grid">
                    {['16px', '24px', '32px', '48px', '64px', '80px'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={`brx-tag-pill ${eff.size === preset ? 'active' : ''}`}
                        onClick={() => update({ size: preset })}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color */}
                <div className="brx-control-field">
                  <label className="brx-label">Icon Color</label>
                  <div className="brx-color-row">
                    <input
                      type="color"
                      className="brx-color-picker"
                      value={eff.color || '#1e3d2b'}
                      onChange={(e) => update({ color: e.target.value })}
                    />
                    <input
                      type="text"
                      className="brx-input brx-color-input"
                      value={eff.color || ''}
                      onChange={(e) => update({ color: e.target.value })}
                      placeholder="#1e3d2b or currentColor"
                    />
                    {eff.color && (
                      <button
                        type="button"
                        className="brx-tag-pill"
                        onClick={() => update({ color: '' })}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="brx-palette-dots">
                    {COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className="brx-palette-dot"
                        style={{ backgroundColor: hex }}
                        title={hex}
                        onClick={() => update({ color: hex })}
                      />
                    ))}
                  </div>
                </div>

                {/* Stroke Width */}
                <div className="brx-control-field">
                  <label className="brx-label">Stroke Thickness</label>
                  <div className="brx-segmented-bar">
                    {[
                      { val: 1, label: 'Thin (1)' },
                      { val: 1.5, label: 'Light (1.5)' },
                      { val: 2, label: 'Regular (2)' },
                      { val: 2.5, label: 'Bold (2.5)' },
                      { val: 3, label: 'Thick (3)' },
                    ].map((sw) => (
                      <button
                        key={sw.val}
                        type="button"
                        className={`brx-segment-btn ${(eff.strokeWidth ?? 2) === sw.val ? 'active' : ''}`}
                        onClick={() => update({ strokeWidth: sw.val })}
                      >
                        {sw.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Alignment */}
                <div className="brx-control-field">
                  <label className="brx-label">Alignment</label>
                  <div className="brx-segmented-bar">
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        className={`brx-segment-btn ${(eff.align || 'left') === align ? 'active' : ''}`}
                        onClick={() => update({ align })}
                      >
                        {align.charAt(0).toUpperCase() + align.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ACCORDION 2: ICON BADGE / BACKGROUND */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'badge' ? 'open' : ''}`}
              onClick={() => toggleGroup('badge')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v11a3 3 0 106 0V4a2 2 0 00-2-2H4zm1 14a1 1 0 100-2 1 1 0 000 2zm5-1.757l4.9-4.9a2 2 0 000-2.828L13.414 5.1a2 2 0 00-2.828 0L7.5 8.186V14.243z" clipRule="evenodd" />
                </svg>
                Badge, Background &amp; Border
              </span>
              <svg className={`brx-chevron ${openGroup === 'badge' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'badge' && (
              <div className="brx-accordion-body">
                {/* Container Dimensions (Width x Height, default 150x150px) */}
                <div className="brx-grid-2">
                  <div className="brx-control-field">
                    <label className="brx-label">Container Width</label>
                    <input
                      type="text"
                      className="brx-input"
                      aria-label="Icon container width"
                      value={eff.containerWidth ?? '150px'}
                      onChange={(e) => update({ containerWidth: e.target.value })}
                      placeholder="150px"
                    />
                  </div>
                  <div className="brx-control-field">
                    <label className="brx-label">Container Height</label>
                    <input
                      type="text"
                      className="brx-input"
                      aria-label="Icon container height"
                      value={eff.containerHeight ?? '150px'}
                      onChange={(e) => update({ containerHeight: e.target.value })}
                      placeholder="150px"
                    />
                  </div>
                </div>

                {/* Background Color */}
                <div className="brx-control-field">
                  <label className="brx-label">Badge Background Color</label>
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
                      onChange={(e) => update({ backgroundColor: e.target.value })}
                      placeholder="e.g. #f1f5f9 or transparent"
                    />
                    {eff.backgroundColor && (
                      <button
                        type="button"
                        className="brx-tag-pill"
                        onClick={() => update({ backgroundColor: '' })}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Padding (Badge Padding) */}
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <span className="brx-sublabel">Badge Inner Padding</span>
                    <button
                      type="button"
                      className={`brx-link-btn ${paddingLinked ? 'active' : ''}`}
                      onClick={() => setPaddingLinked(!paddingLinked)}
                      title={paddingLinked ? 'Unlink sides' : 'Link sides'}
                    >
                      🔗
                    </button>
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
                      <span className="brx-box-center-label">PADDING</span>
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

                {/* Border Radius */}
                <div className="brx-control-field">
                  <div className="brx-control-header">
                    <label className="brx-label">Border Radius</label>
                    <span className="brx-meta-hint">Circle = 9999px</span>
                  </div>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.borderRadius || ''}
                    onChange={(e) => update({ borderRadius: e.target.value })}
                    placeholder="e.g. 8px or 9999px (Circle)"
                  />
                  <div className="brx-tag-grid">
                    {['0', '4px', '8px', '16px', '9999px'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={`brx-tag-pill ${eff.borderRadius === preset ? 'active' : ''}`}
                        onClick={() => update({ borderRadius: preset })}
                      >
                        {preset === '9999px' ? 'Circle' : preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Border */}
                <div className="brx-grid-2">
                  <div className="brx-control-field">
                    <label className="brx-label">Border Style</label>
                    <BrxSelect
                      value={eff.borderStyle || 'none'}
                      disabled={readOnly}
                      ariaLabel="Border Style"
                      options={[
                        { value: 'none', label: 'None' },
                        { value: 'solid', label: 'Solid' },
                        { value: 'dashed', label: 'Dashed' },
                        { value: 'dotted', label: 'Dotted' },
                      ]}
                      onChange={(val) => update({ borderStyle: val as IconSettings['borderStyle'] })}
                    />
                  </div>
                  <div className="brx-control-field">
                    <label className="brx-label">Border Width</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.borderWidth || ''}
                      onChange={(e) => update({ borderWidth: e.target.value })}
                      placeholder="1px"
                    />
                  </div>
                </div>

                {eff.borderStyle && eff.borderStyle !== 'none' && (
                  <div className="brx-control-field">
                    <label className="brx-label">Border Color</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.borderColor || ''}
                      onChange={(e) => update({ borderColor: e.target.value })}
                      placeholder="#cbd5e1"
                    />
                  </div>
                )}

                {/* Box Shadow */}
                <div className="brx-control-field">
                  <label className="brx-label">Box Shadow</label>
                  <BrxSelect
                    value={eff.boxShadow || 'none'}
                    disabled={readOnly}
                    ariaLabel="Box Shadow"
                    options={SHADOW_PRESETS}
                    onChange={(val) => update({ boxShadow: val })}
                  />
                </div>
              </div>
            )}
          </div>

          {/* ACCORDION 3: SPACING (MARGIN) */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'spacing' ? 'open' : ''}`}
              onClick={() => toggleGroup('spacing')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M3 3a1 1 0 011-1h12a1 1 0 011 1v14a1 1 0 01-1 1H4a1 1 0 01-1-1V3zm2 2v10h10V5H5z" clipRule="evenodd" />
                </svg>
                Spacing (Margin)
              </span>
              <svg className={`brx-chevron ${openGroup === 'spacing' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'spacing' && (
              <div className="brx-accordion-body">
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <span className="brx-sublabel">Margin</span>
                    <button
                      type="button"
                      className={`brx-link-btn ${marginLinked ? 'active' : ''}`}
                      onClick={() => setMarginLinked(!marginLinked)}
                      title={marginLinked ? 'Unlink sides' : 'Link sides'}
                    >
                      🔗
                    </button>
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
                      <span className="brx-box-center-label">MARGIN</span>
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
              </div>
            )}
          </div>

          {/* ACCORDION 4: CUSTOM CSS */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'custom' ? 'open' : ''}`}
              onClick={() => toggleGroup('custom')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M12.316 3.051a1 1 0 01.633 1.265l-4 12a1 1 0 11-1.898-.632l4-12a1 1 0 011.265-.633zM5.707 6.293a1 1 0 010 1.414L3.414 10l2.293 2.293a1 1 0 11-1.414 1.414l-3-3a1 1 0 010-1.414l3-3a1 1 0 011.414 0zm8.586 0a1 1 0 011.414 0l3 3a1 1 0 010 1.414l-3 3a1 1 0 11-1.414-1.414L16.586 10l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
                Custom CSS &amp; Classes
              </span>
              <svg className={`brx-chevron ${openGroup === 'custom' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'custom' && (
              <div className="brx-accordion-body">
                <div className="brx-control-field">
                  <label className="brx-label">CSS Class Names</label>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.customClass || ''}
                    onChange={(e) => update({ customClass: e.target.value })}
                    placeholder="feature-icon icon-bounce"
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
