import { useState } from 'react';
import type { LayoutSettings, SpacingValue, LayoutHtmlTag } from '../layout-common.js';
import { BrxSelect } from './brx-select.js';
import { contrastAdvice, LIGHT_TEXT } from './contrast.js';
import {
  applyResponsivePatch,
  clearResponsiveKeys,
  hasResponsiveOverride,
  resolveEffectiveSettings,
} from '../../responsive.js';
import { ResponsiveBreakpointBar, useResponsiveBreakpoint } from './responsive-context.js';

interface BricksLayoutInspectorProps {
  type: 'section' | 'container' | 'block';
  value?: LayoutSettings;
  onChange: (value: LayoutSettings) => void;
  readOnly?: boolean;
  styleOnly?: boolean;
}

const COLOR_SWATCHES = [
  '#000000',
  '#ffffff',
  '#1e3d2b', // Brand deep green
  '#f7f5ee', // Brand light cream
  '#3b82f6', // Blue
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ef4444', // Red
  '#0f172a', // Slate dark
  '#f8fafc', // Slate light
];

const SHADOW_PRESETS = [
  { label: 'None', value: 'none' },
  { label: 'Small', value: '0 1px 3px rgba(0, 0, 0, 0.1)' },
  { label: 'Medium', value: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)' },
  { label: 'Large', value: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)' },
  { label: 'Elevated', value: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)' },
];

export function BricksLayoutInspector({
  type,
  value = {} as LayoutSettings,
  onChange,
  readOnly = false,
  styleOnly = false,
}: BricksLayoutInspectorProps) {
  const [activeTab, setActiveTab] = useState<'content' | 'style'>(styleOnly ? 'style' : 'content');
  const [openGroup, setOpenGroup] = useState<string>(styleOnly ? '' : 'layout');
  const [breakpoint, setBreakpoint] = useResponsiveBreakpoint();

  // Spacing link toggles
  const [marginLinked, setMarginLinked] = useState<boolean>(false);
  const [paddingLinked, setPaddingLinked] = useState<boolean>(true);

  const eff = resolveEffectiveSettings(value as Record<string, unknown>, breakpoint) as LayoutSettings;

  // Warn when the theme's (or chosen) text colour would be hard to read on this background.
  const contrastHint = contrastAdvice(eff.backgroundColor, eff.color);

  const update = (patch: Partial<LayoutSettings>) => {
    if (readOnly) return;
    if (activeTab === 'style') {
      onChange(applyResponsivePatch(value as Record<string, unknown>, breakpoint, patch) as LayoutSettings);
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

  const getElementBadge = () => {
    switch (type) {
      case 'section':
        return {
          title: 'Section',
          badge: 'SECTION',
          desc: 'Top-level semantic full-width layout wrapper.',
        };
      case 'container':
        return {
          title: 'Container',
          badge: 'CONTAINER',
          desc: 'Centered max-width wrapper with flexbox layout.',
        };
      case 'block':
        return {
          title: 'Block',
          badge: 'BLOCK',
          desc: 'Flexible layout unit for columns, cards, and items.',
        };
    }
  };

  const meta = getElementBadge();

  return (
    <div className="brx-inspector">
      {/* Top Main Tabs: Content & Style */}
      {!styleOnly && <div className="brx-tab-nav" role="tablist">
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
      </div>}

      {/* ----------------- CONTENT TAB ----------------- */}
      {activeTab === 'content' && (
        <div className="brx-tab-content">
          {/* Element Banner */}
          <div className="brx-element-badge">
            <div className="brx-element-badge__header">
              <span className="brx-badge-pill">{meta.badge}</span>
              <span className="brx-element-title">{meta.title} Element</span>
            </div>
            <p className="brx-element-desc">{meta.desc}</p>
          </div>

          {/* HTML Tag */}
          <div className="brx-control-field">
            <div className="brx-control-header">
              <label className="brx-label">HTML Tag</label>
              <span className="brx-meta-hint">Semantic root</span>
            </div>
            <div className="brx-tag-grid">
              {(type === 'section'
                ? ['section', 'div', 'header', 'footer', 'main', 'article']
                : ['div', 'section', 'article', 'aside', 'main', 'header', 'footer', 'li']
              ).map((tagOption) => (
                <button
                  key={tagOption}
                  type="button"
                  className={`brx-tag-pill ${
                    (value.tag || (type === 'section' ? 'section' : 'div')) === tagOption
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => update({ tag: tagOption as LayoutHtmlTag })}
                >
                  &lt;{tagOption}&gt;
                </button>
              ))}
            </div>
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
              placeholder="e.g. hero-section, features-grid"
            />
          </div>

          {/* Link Wrapper */}
          <div className="brx-control-field">
            <div className="brx-control-header">
              <label className="brx-label">Link (Optional)</label>
              <span className="brx-meta-hint">Wrap element in link</span>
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
                Open in new tab
              </label>
            )}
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
          {/* ACCORDION 1: LAYOUT & FLEXBOX */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'layout' ? 'open' : ''}`}
              onClick={() => toggleGroup('layout')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
                </svg>
                Layout &amp; Flexbox
              </span>
              <svg className={`brx-chevron ${openGroup === 'layout' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'layout' && (
              <div className="brx-accordion-body">
                {/* Display */}
                <div className="brx-control-field">
                  <label className="brx-label">Display</label>
                  <div className="brx-segmented-bar">
                    {(['flex', 'block', 'grid', 'none'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={`brx-segment-btn ${(eff.display || 'flex') === d ? 'active' : ''}`}
                        onClick={() => update({ display: d })}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                {(eff.display || 'flex') === 'flex' && (
                  <>
                    {/* Direction */}
                    <div className="brx-control-field">
                      <div className="brx-control-header">
                        <label className="brx-label">Direction</label>
                        <span className="brx-meta-hint">Flex flow</span>
                      </div>
                      <div className="brx-direction-buttons">
                        {[
                          { val: 'row', label: 'Row →', title: 'Horizontal (left to right)' },
                          { val: 'column', label: 'Column ↓', title: 'Vertical (top to bottom)' },
                          { val: 'row-reverse', label: 'Row ←', title: 'Horizontal reverse' },
                          { val: 'column-reverse', label: 'Col ↑', title: 'Vertical reverse' },
                        ].map((dir) => (
                          <button
                            key={dir.val}
                            type="button"
                            title={dir.title}
                            className={`brx-dir-btn ${(eff.flexDirection || 'column') === dir.val ? 'active' : ''}`}
                            onClick={() => update({ flexDirection: dir.val as LayoutSettings['flexDirection'] })}
                          >
                            {dir.label}
                          </button>
                        ))}
                      </div>
                      {(eff.flexDirection === 'row' || eff.flexDirection === 'row-reverse') && (
                        <label className="brx-checkbox-label">
                          <input
                            type="checkbox"
                            checked={eff.stackOnMobile !== false}
                            onChange={(e) => update({ stackOnMobile: e.target.checked })}
                          />
                          Stack on mobile (children go full-width on narrow screens)
                        </label>
                      )}
                    </div>

                    {/* Align Items (Cross axis) */}
                    <div className="brx-control-field">
                      <div className="brx-control-header">
                        <label className="brx-label">Align Items</label>
                        <span className="brx-meta-hint">Cross axis</span>
                      </div>
                      <div className="brx-segmented-bar">
                        {[
                          { val: 'flex-start', label: 'Start' },
                          { val: 'center', label: 'Center' },
                          { val: 'flex-end', label: 'End' },
                          { val: 'stretch', label: 'Stretch' },
                        ].map((item) => (
                          <button
                            key={item.val}
                            type="button"
                            className={`brx-segment-btn ${(eff.alignItems || 'stretch') === item.val ? 'active' : ''}`}
                            onClick={() => update({ alignItems: item.val as LayoutSettings['alignItems'] })}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Justify Content (Main axis) */}
                    <div className="brx-control-field">
                      <div className="brx-control-header">
                        <label className="brx-label">Justify Content</label>
                        <span className="brx-meta-hint">Main axis</span>
                      </div>
                      <div className="brx-segmented-bar brx-wrap-bar">
                        {[
                          { val: 'flex-start', label: 'Start' },
                          { val: 'center', label: 'Center' },
                          { val: 'flex-end', label: 'End' },
                          { val: 'space-between', label: 'Between' },
                          { val: 'space-around', label: 'Around' },
                        ].map((item) => (
                          <button
                            key={item.val}
                            type="button"
                            className={`brx-segment-btn ${(eff.justifyContent || 'flex-start') === item.val ? 'active' : ''}`}
                            onClick={() => update({ justifyContent: item.val as LayoutSettings['justifyContent'] })}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Flex Wrap & Gap Row */}
                    <div className="brx-grid-2">
                      <div className="brx-control-field">
                        <label className="brx-label">Flex Wrap</label>
                        <BrxSelect
                          value={eff.flexWrap || 'nowrap'}
                          disabled={readOnly}
                          ariaLabel="Flex Wrap"
                          options={[
                            { value: 'nowrap', label: 'No Wrap' },
                            { value: 'wrap', label: 'Wrap' },
                            { value: 'wrap-reverse', label: 'Wrap Reverse' },
                          ]}
                          onChange={(val) => update({ flexWrap: val as LayoutSettings['flexWrap'] })}
                        />
                      </div>

                      <div className="brx-control-field">
                        <div className="brx-control-header">
                          <label className="brx-label">Gap</label>
                          <BrxSelect
                            className="brx-unit-select"
                            value={eff.gapUnit || 'px'}
                            disabled={readOnly}
                            ariaLabel="Gap Unit"
                            options={[
                              { value: 'px', label: 'px' },
                              { value: 'rem', label: 'rem' },
                              { value: '%', label: '%' },
                            ]}
                            onChange={(val) => update({ gapUnit: val })}
                          />
                        </div>
                        <input
                          type="text"
                          className="brx-input"
                          value={eff.gap || ''}
                          onChange={(e) => update({ gap: e.target.value })}
                          placeholder="e.g. 24"
                        />
                      </div>
                    </div>

                    {/* Quick Gap Chips */}
                    <div className="brx-tag-grid">
                      {['0', '8', '16', '24', '32', '48'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          className={`brx-tag-pill ${eff.gap === preset ? 'active' : ''}`}
                          onClick={() => update({ gap: preset, gapUnit: 'px' })}
                        >
                          {preset}px
                        </button>
                      ))}
                    </div>

                    {/* Flex Child Sizing (Grow, Shrink, Basis) */}
                    <div className="brx-subgroup">
                      <span className="brx-sublabel">Child Sizing (If inside Flex)</span>
                      <div className="brx-grid-3">
                        <div>
                          <span className="brx-mini-label">Grow</span>
                          <input
                            type="text"
                            className="brx-input"
                            value={eff.flexGrow ?? ''}
                            onChange={(e) => update({ flexGrow: e.target.value })}
                            placeholder="0"
                          />
                        </div>
                        <div>
                          <span className="brx-mini-label">Shrink</span>
                          <input
                            type="text"
                            className="brx-input"
                            value={eff.flexShrink ?? ''}
                            onChange={(e) => update({ flexShrink: e.target.value })}
                            placeholder="1"
                          />
                        </div>
                        <div>
                          <span className="brx-mini-label">Basis</span>
                          <input
                            type="text"
                            className="brx-input"
                            value={eff.flexBasis || ''}
                            onChange={(e) => update({ flexBasis: e.target.value })}
                            placeholder="auto / 50%"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* ACCORDION 2: SPACING (BOX MODEL) */}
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
                Spacing (Box Model)
              </span>
              <svg className={`brx-chevron ${openGroup === 'spacing' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'spacing' && (
              <div className="brx-accordion-body">
                {/* MARGIN BOX */}
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <span className="brx-sublabel">Margin</span>
                    <div className="brx-subgroup-actions">
                      <button
                        type="button"
                        className="brx-tag-pill"
                        title="Center Horizontally (margin-inline: auto)"
                        onClick={() =>
                          update({
                            margin: {
                              ...margin,
                              top: margin.top || '0',
                              right: 'auto',
                              bottom: margin.bottom || '0',
                              left: 'auto',
                            },
                          })
                        }
                      >
                        Auto Center
                      </button>
                      <button
                        type="button"
                        className={`brx-link-btn ${marginLinked ? 'active' : ''}`}
                        title={marginLinked ? 'Unlink 4 sides' : 'Link all sides together'}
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
                          { value: '%', label: '%' },
                        ]}
                        onChange={(val) =>
                          update({
                            margin: { ...margin, unit: val },
                          })
                        }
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

                {/* PADDING BOX */}
                <div className="brx-subgroup">
                  <div className="brx-subgroup-header">
                    <span className="brx-sublabel">Padding</span>
                    <div className="brx-subgroup-actions">
                      <button
                        type="button"
                        className={`brx-link-btn ${paddingLinked ? 'active' : ''}`}
                        title={paddingLinked ? 'Unlink 4 sides' : 'Link all sides together'}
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
                          { value: '%', label: '%' },
                        ]}
                        onChange={(val) =>
                          update({
                            padding: { ...padding, unit: val },
                          })
                        }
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
              </div>
            )}
          </div>

          {/* ACCORDION 3: SIZING */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'sizing' ? 'open' : ''}`}
              onClick={() => toggleGroup('sizing')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 11-1.414 1.414L5 7.414V9a1 1 0 01-2 0V4zm9 1a1 1 0 110-2h4a1 1 0 011 1v4a1 1 0 11-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L14.586 5H12zm-7 9a1 1 0 012 0v1.586l2.293-2.293a1 1 0 011.414 1.414L8.414 17H10a1 1 0 110 2H6a1 1 0 01-1-1v-4zm11 1a1 1 0 011-1h-1.586l2.293-2.293a1 1 0 111.414 1.414L15.414 17H17a1 1 0 110 2h-4a1 1 0 01-1-1v-4a1 1 0 112 0v1.586z" clipRule="evenodd" />
                </svg>
                Sizing
              </span>
              <svg className={`brx-chevron ${openGroup === 'sizing' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'sizing' && (
              <div className="brx-accordion-body">
                {/* Width & Max-Width */}
                <div className="brx-grid-2">
                  <div className="brx-control-field">
                    <label className="brx-label">Width</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.width || ''}
                      onChange={(e) => update({ width: e.target.value })}
                      placeholder="100% / auto"
                    />
                  </div>
                  <div className="brx-control-field">
                    <label className="brx-label">Max Width</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.maxWidth || ''}
                      onChange={(e) => update({ maxWidth: e.target.value })}
                      placeholder="1200px / none"
                    />
                  </div>
                </div>

                {/* Quick Width Presets */}
                <div className="brx-tag-grid">
                  {['100%', '1200px', '1380px', 'auto', 'none'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="brx-tag-pill"
                      onClick={() =>
                        preset === '1200px' || preset === '1380px' || preset === 'none'
                          ? update({ maxWidth: preset })
                          : update({ width: preset })
                      }
                    >
                      {preset}
                    </button>
                  ))}
                </div>

                {/* Height & Min-Height */}
                <div className="brx-grid-2">
                  <div className="brx-control-field">
                    <label className="brx-label">Height</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.height || ''}
                      onChange={(e) => update({ height: e.target.value })}
                      placeholder="auto / 400px"
                    />
                  </div>
                  <div className="brx-control-field">
                    <label className="brx-label">Min Height</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.minHeight || ''}
                      onChange={(e) => update({ minHeight: e.target.value })}
                      placeholder="400px / 100vh"
                    />
                  </div>
                </div>

                {/* Overflow */}
                <div className="brx-control-field">
                  <label className="brx-label">Overflow</label>
                  <BrxSelect
                    value={eff.overflow || 'visible'}
                    disabled={readOnly}
                    ariaLabel="Overflow"
                    options={[
                      { value: 'visible', label: 'Visible' },
                      { value: 'hidden', label: 'Hidden' },
                      { value: 'scroll', label: 'Scroll' },
                      { value: 'auto', label: 'Auto' },
                    ]}
                    onChange={(val) => update({ overflow: val as LayoutSettings['overflow'] })}
                  />
                </div>
              </div>
            )}
          </div>

          {/* ACCORDION 4: BACKGROUND */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'background' ? 'open' : ''}`}
              onClick={() => toggleGroup('background')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M4 2a2 2 0 00-2 2v11a3 3 0 106 0V4a2 2 0 00-2-2H4zm1 14a1 1 0 100-2 1 1 0 000 2zm5-1.757l4.9-4.9a2 2 0 000-2.828L13.414 5.1a2 2 0 00-2.828 0L7.5 8.186V14.243z" clipRule="evenodd" />
                </svg>
                Background
              </span>
              <svg className={`brx-chevron ${openGroup === 'background' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'background' && (
              <div className="brx-accordion-body">
                {/* Background Color */}
                <div className="brx-control-field">
                  <label className="brx-label">Background Color</label>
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
                      placeholder="#1e3d2b or transparent"
                    />
                    {eff.backgroundColor && (
                      <button
                        type="button"
                        className="brx-tag-pill"
                        title="Clear color"
                        onClick={() => update({ backgroundColor: '' })}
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
                        onClick={() => update({ backgroundColor: hex })}
                      />
                    ))}
                  </div>
                  {contrastHint && (
                    <div className="brx-contrast-warning" role="status">
                      <span>
                        Text may be hard to read on this background (contrast {contrastHint.ratio.toFixed(1)}:1, needs 4.5:1).
                      </span>
                      <button
                        type="button"
                        className="brx-tag-pill"
                        onClick={() => update({ color: contrastHint.suggestion })}
                      >
                        Use {contrastHint.suggestion === LIGHT_TEXT ? 'light' : 'dark'} text
                      </button>
                    </div>
                  )}
                </div>

                {/* Background Image / Gradient */}
                <div className="brx-control-field">
                  <label className="brx-label">Background Image URL / Gradient</label>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.backgroundImage || ''}
                    onChange={(e) => update({ backgroundImage: e.target.value })}
                    placeholder="https://... or linear-gradient(...)"
                  />
                </div>

                {eff.backgroundImage && (
                  <>
                    <div className="brx-grid-2">
                      <div className="brx-control-field">
                        <label className="brx-label">Size</label>
                        <BrxSelect
                          value={eff.backgroundSize || 'cover'}
                          disabled={readOnly}
                          ariaLabel="Background Size"
                          options={[
                            { value: 'cover', label: 'Cover' },
                            { value: 'contain', label: 'Contain' },
                            { value: 'auto', label: 'Auto' },
                          ]}
                          onChange={(val) => update({ backgroundSize: val as LayoutSettings['backgroundSize'] })}
                        />
                      </div>

                      <div className="brx-control-field">
                        <label className="brx-label">Repeat</label>
                        <BrxSelect
                          value={eff.backgroundRepeat || 'no-repeat'}
                          disabled={readOnly}
                          ariaLabel="Background Repeat"
                          options={[
                            { value: 'no-repeat', label: 'No Repeat' },
                            { value: 'repeat', label: 'Repeat' },
                            { value: 'repeat-x', label: 'Repeat X' },
                            { value: 'repeat-y', label: 'Repeat Y' },
                          ]}
                          onChange={(val) => update({ backgroundRepeat: val as LayoutSettings['backgroundRepeat'] })}
                        />
                      </div>
                    </div>

                    <div className="brx-control-field">
                      <label className="brx-label">Position</label>
                      <input
                        type="text"
                        className="brx-input"
                        value={eff.backgroundPosition || 'center center'}
                        onChange={(e) => update({ backgroundPosition: e.target.value })}
                        placeholder="center center"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* ACCORDION 5: BORDERS & SHADOW */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'borders' ? 'open' : ''}`}
              onClick={() => toggleGroup('borders')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm2 2v8h8V6H5z" clipRule="evenodd" />
                </svg>
                Borders &amp; Shadow
              </span>
              <svg className={`brx-chevron ${openGroup === 'borders' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'borders' && (
              <div className="brx-accordion-body">
                {/* Border Style & Width */}
                <div className="brx-grid-2">
                  <div className="brx-control-field">
                    <label className="brx-label">Style</label>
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
                      onChange={(val) => update({ borderStyle: val as LayoutSettings['borderStyle'] })}
                    />
                  </div>
                  <div className="brx-control-field">
                    <label className="brx-label">Width</label>
                    <input
                      type="text"
                      className="brx-input"
                      value={eff.borderWidth || ''}
                      onChange={(e) => update({ borderWidth: e.target.value })}
                      placeholder="1px"
                    />
                  </div>
                </div>

                {/* Border Color */}
                {eff.borderStyle && eff.borderStyle !== 'none' && (
                  <div className="brx-control-field">
                    <label className="brx-label">Border Color</label>
                    <div className="brx-color-row">
                      <input
                        type="color"
                        className="brx-color-picker"
                        value={eff.borderColor || '#cbd5e1'}
                        onChange={(e) => update({ borderColor: e.target.value })}
                      />
                      <input
                        type="text"
                        className="brx-input brx-color-input"
                        value={eff.borderColor || ''}
                        onChange={(e) => update({ borderColor: e.target.value })}
                        placeholder="#cbd5e1"
                      />
                    </div>
                  </div>
                )}

                {/* Border Radius */}
                <div className="brx-control-field">
                  <div className="brx-control-header">
                    <label className="brx-label">Border Radius</label>
                    <span className="brx-meta-hint">Corner roundness</span>
                  </div>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.borderRadius || ''}
                    onChange={(e) => update({ borderRadius: e.target.value })}
                    placeholder="8px / 12px"
                  />
                  <div className="brx-tag-grid">
                    {['0', '4px', '8px', '16px', '9999px'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={`brx-tag-pill ${eff.borderRadius === preset ? 'active' : ''}`}
                        onClick={() => update({ borderRadius: preset })}
                      >
                        {preset === '9999px' ? 'Full' : preset}
                      </button>
                    ))}
                  </div>
                </div>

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

          {/* ACCORDION 6: TYPOGRAPHY (INHERITED) */}
          <div className="brx-accordion-item">
            <button
              type="button"
              className={`brx-accordion-header ${openGroup === 'typography' ? 'open' : ''}`}
              onClick={() => toggleGroup('typography')}
            >
              <span className="brx-accordion-title">
                <svg className="brx-group-icon" viewBox="0 0 20 20" fill="currentColor" width="16" height="16">
                  <path d="M7 3a1 1 0 000 2h6a1 1 0 100-2H7zM4 7a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM2 11a2 2 0 012-2h12a2 2 0 012 2v4a2 2 0 01-2 2H4a2 2 0 01-2-2v-4z" />
                </svg>
                Typography (Inherited)
              </span>
              <svg className={`brx-chevron ${openGroup === 'typography' ? 'rotate' : ''}`} viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>

            {openGroup === 'typography' && (
              <div className="brx-accordion-body">
                {/* Text Color */}
                <div className="brx-control-field">
                  <label className="brx-label">Default Text Color</label>
                  <div className="brx-color-row">
                    <input
                      type="color"
                      className="brx-color-picker"
                      value={eff.color || '#000000'}
                      onChange={(e) => update({ color: e.target.value })}
                    />
                    <input
                      type="text"
                      className="brx-input brx-color-input"
                      value={eff.color || ''}
                      onChange={(e) => update({ color: e.target.value })}
                      placeholder="#1e3d2b"
                    />
                  </div>
                </div>

                {/* Text Align */}
                <div className="brx-control-field">
                  <label className="brx-label">Text Align</label>
                  <div className="brx-segmented-bar">
                    {(['left', 'center', 'right', 'justify'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        className={`brx-segment-btn ${(eff.textAlign || 'left') === align ? 'active' : ''}`}
                        onClick={() => update({ textAlign: align })}
                      >
                        {align}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ACCORDION 7: CUSTOM CSS */}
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
                  <div className="brx-control-header">
                    <label className="brx-label">CSS Class Names</label>
                    <span className="brx-meta-hint">Space-separated</span>
                  </div>
                  <input
                    type="text"
                    className="brx-input"
                    value={eff.customClass || ''}
                    onChange={(e) => update({ customClass: e.target.value })}
                    placeholder="my-custom-card shadow-hover"
                  />
                </div>
                {type === 'section' && (
                  <label className="brx-checkbox-row" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(eff.deferRendering)}
                      onChange={(e) => update({ deferRendering: e.target.checked })}
                    />
                    <span>Defer off-screen rendering (below fold)</span>
                  </label>
                )}
                {(type === 'section' || type === 'block') && (
                  <div className="brx-control-field" style={{ marginTop: 8 }}>
                    <div className="brx-control-header">
                      <span className="brx-mini-label">Scroll reveal</span>
                    </div>
                    <BrxSelect
                      value={eff.revealAnimation || 'none'}
                      onChange={(v) => update({ revealAnimation: v as 'none' | 'fade-up' })}
                      options={[
                        { label: 'None', value: 'none' },
                        { label: 'Fade up on scroll (CSS-only)', value: 'fade-up' },
                      ]}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
