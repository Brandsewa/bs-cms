import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { LucideIcon } from './lucide-icon.js';
import { BricksIconInspector } from './bricks-controls/icon-inspector.js';
import { formatSideValue, type SpacingValue } from './layout-common.js';
import type { ResponsiveOverrides } from '../responsive.js';

export interface IconSettings {
  // Content Tab
  icon?: string;
  link?: string;
  linkTarget?: '_self' | '_blank';
  customId?: string;

  // Style Tab - Icon
  size?: number | string;
  color?: string;
  strokeWidth?: number;
  align?: 'left' | 'center' | 'right';

  // Style Tab - Badge Background & Border
  containerWidth?: string;
  containerHeight?: string;
  backgroundColor?: string;
  padding?: SpacingValue;
  borderRadius?: string;
  borderWidth?: string;
  borderStyle?: 'none' | 'solid' | 'dashed' | 'dotted';
  borderColor?: string;
  boxShadow?: string;

  // Style Tab - Spacing
  margin?: SpacingValue;

  // Style Tab - Custom CSS
  customClass?: string;

  // Responsive per-breakpoint overrides (tablet <= 1024px, mobile <= 767px)
  responsive?: ResponsiveOverrides<IconSettings>;
}

export interface IconProps {
  settings: IconSettings;
}

export const defaultIconSettings: IconSettings = {
  icon: 'star',
  size: '32px',
  color: '#1e3d2b',
  strokeWidth: 2,
  align: 'left',
  containerWidth: '150px',
  containerHeight: '150px',
  margin: { top: '0', right: '0', bottom: '16', left: '0', unit: 'px' },
};

export function computeIconWrapperStyles(s: IconSettings = {}): React.CSSProperties {
  const styles: React.CSSProperties = {
    display: 'flex',
    boxSizing: 'border-box',
    width: '100%',
  };

  const align = s.align || 'left';
  if (align === 'center') {
    styles.justifyContent = 'center';
  } else if (align === 'right') {
    styles.justifyContent = 'flex-end';
  } else {
    styles.justifyContent = 'flex-start';
  }

  // Margin
  const mUnit = s.margin?.unit || 'px';
  if (s.margin?.top) styles.marginTop = formatSideValue(s.margin.top, mUnit);
  if (s.margin?.right) styles.marginRight = formatSideValue(s.margin.right, mUnit);
  if (s.margin?.bottom) styles.marginBottom = formatSideValue(s.margin.bottom, mUnit);
  if (s.margin?.left) styles.marginLeft = formatSideValue(s.margin.left, mUnit);

  return styles;
}

export function computeIconBadgeStyles(s: IconSettings = {}): React.CSSProperties {
  const styles: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    lineHeight: 0,
  };

  // Independent Container Width & Height (default 150 x 150 px)
  const cw = formatSideValue(s.containerWidth ?? '150px', 'px');
  const ch = formatSideValue(s.containerHeight ?? '150px', 'px');
  if (cw) styles.width = cw;
  if (ch) styles.height = ch;

  // Padding (inner badge space around SVG)
  const pUnit = s.padding?.unit || 'px';
  if (s.padding?.top) styles.paddingTop = formatSideValue(s.padding.top, pUnit);
  if (s.padding?.right) styles.paddingRight = formatSideValue(s.padding.right, pUnit);
  if (s.padding?.bottom) styles.paddingBottom = formatSideValue(s.padding.bottom, pUnit);
  if (s.padding?.left) styles.paddingLeft = formatSideValue(s.padding.left, pUnit);

  // Background
  if (s.backgroundColor) styles.backgroundColor = s.backgroundColor;

  // Border & Radius
  if (s.borderRadius) styles.borderRadius = s.borderRadius;
  if (s.borderWidth) styles.borderWidth = s.borderWidth;
  if (s.borderStyle && s.borderStyle !== 'none') styles.borderStyle = s.borderStyle;
  if (s.borderColor) styles.borderColor = s.borderColor;
  if (s.boxShadow && s.boxShadow !== 'none') styles.boxShadow = s.boxShadow;

  return styles;
}

export function parseIconSize(val?: number | string): number {
  if (typeof val === 'number') return val;
  if (!val) return 32;
  const num = parseInt(String(val).replace(/[^0-9.-]/g, ''), 10);
  return isNaN(num) || num <= 0 ? 32 : num;
}

/**
 * Bricks-inspired Icon Element for BS CMS Page Builder.
 * Renders any of the 1,800+ Lucide SVG icons with full control over size,
 * color, stroke width, badge backgrounds, borders, spacing, and link wraps.
 */
export const Icon: ComponentConfig<IconProps> = {
  label: 'Icon',
  fields: {
    settings: {
      type: 'custom',
      label: 'Icon Settings',
      render: ({ value, onChange, readOnly }) => (
        <BricksIconInspector
          value={value as IconSettings}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    },
  },
  defaultProps: {
    settings: defaultIconSettings,
  },
  render: ({ id, settings: rawSettings }) => {
    const s: IconSettings = {
      ...defaultIconSettings,
      ...(rawSettings || {}),
    };

    const iconName = s.icon || 'star';
    const numSize = parseIconSize(s.size);
    const strokeWidth = s.strokeWidth ?? 2;
    const color = s.color || 'currentColor';

    const wrapperStyles = computeIconWrapperStyles(s);
    const badgeStyles = computeIconBadgeStyles(s);
    const domId = s.customId || id;
    const classes = ['bs-icon-wrapper', s.customClass].filter(Boolean).join(' ');

    const iconContent = (
      <span className="bs-icon-badge" style={badgeStyles}>
        <LucideIcon
          name={iconName}
          size={numSize}
          color={color}
          strokeWidth={strokeWidth}
          className="bs-icon__svg"
        />
      </span>
    );

    return (
      <div id={domId} className={classes} style={wrapperStyles}>
        {s.link ? (
          <a
            href={s.link}
            target={s.linkTarget}
            rel={s.linkTarget === '_blank' ? 'noopener noreferrer' : undefined}
            className="bs-icon__link"
            style={{ display: 'inline-flex', color: 'inherit', textDecoration: 'none' }}
          >
            {iconContent}
          </a>
        ) : (
          iconContent
        )}
      </div>
    );
  },
};
