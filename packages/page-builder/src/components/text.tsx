import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { BricksTextInspector } from './bricks-controls/text-inspector.js';
import type { ResponsiveOverrides } from '../responsive.js';

export interface SpacingValue {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
  unit?: string;
}

export type TextHtmlTag =
  | 'div'
  | 'p'
  | 'span'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'figcaption'
  | 'blockquote';

export interface TextSettings {
  // Content Tab
  text?: string;
  tag?: TextHtmlTag;
  link?: string;
  linkTarget?: '_self' | '_blank';
  wordsLimit?: number;
  readMore?: string;

  // Style Tab - Layout & Spacing
  margin?: SpacingValue;
  padding?: SpacingValue;
  width?: string;
  maxWidth?: string;
  minWidth?: string;
  height?: string;
  position?: 'static' | 'relative' | 'absolute' | 'sticky';
  zIndex?: number;

  // Style Tab - Typography
  color?: string;
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  lineHeight?: string;
  letterSpacing?: string;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  textDecoration?: 'none' | 'underline' | 'line-through';
  fontStyle?: 'normal' | 'italic';

  // Style Tab - Background & Border
  backgroundColor?: string;
  borderWidth?: string;
  borderStyle?: 'none' | 'solid' | 'dashed' | 'dotted' | 'double';
  borderColor?: string;
  borderRadius?: string;
  boxShadow?: string;

  // Style Tab - Custom CSS
  customClass?: string;

  // Responsive per-breakpoint overrides (tablet <= 1024px, mobile <= 767px)
  responsive?: ResponsiveOverrides<TextSettings>;
}

export interface TextProps {
  settings: TextSettings;
}

export const defaultTextSettings: TextSettings = {
  text: 'Here goes your text ... Select any part to customize typography, layout and spacing.',
  tag: 'p',
  margin: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  padding: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  color: '',
  fontFamily: '',
  fontSize: '',
  fontWeight: '400',
  lineHeight: '',
  letterSpacing: '',
  textAlign: 'left',
};

function formatSideValue(val?: string, unit = 'px'): string | undefined {
  if (!val && val !== '0') return undefined;
  const trimmed = String(val).trim();
  if (trimmed === '') return undefined;
  // If already contains a CSS unit or auto/inherit, return as is
  if (/^[0-9.-]+$/.test(trimmed)) {
    return `${trimmed}${unit}`;
  }
  return trimmed;
}

export function computeTextStyles(s: TextSettings = {}): React.CSSProperties {
  const styles: React.CSSProperties = {};

  // Margin
  const mUnit = s.margin?.unit || 'px';
  if (s.margin?.top) styles.marginTop = formatSideValue(s.margin.top, mUnit);
  if (s.margin?.right) styles.marginRight = formatSideValue(s.margin.right, mUnit);
  if (s.margin?.bottom) styles.marginBottom = formatSideValue(s.margin.bottom, mUnit);
  if (s.margin?.left) styles.marginLeft = formatSideValue(s.margin.left, mUnit);

  // Padding
  const pUnit = s.padding?.unit || 'px';
  if (s.padding?.top) styles.paddingTop = formatSideValue(s.padding.top, pUnit);
  if (s.padding?.right) styles.paddingRight = formatSideValue(s.padding.right, pUnit);
  if (s.padding?.bottom) styles.paddingBottom = formatSideValue(s.padding.bottom, pUnit);
  if (s.padding?.left) styles.paddingLeft = formatSideValue(s.padding.left, pUnit);

  // Sizing
  if (s.width) styles.width = s.width;
  if (s.maxWidth) styles.maxWidth = s.maxWidth;
  if (s.minWidth) styles.minWidth = s.minWidth;
  if (s.height) styles.height = s.height;

  // Positioning
  if (s.position && s.position !== 'static') styles.position = s.position;
  if (typeof s.zIndex === 'number') styles.zIndex = s.zIndex;

  // Typography
  if (s.color) styles.color = s.color;
  if (s.fontFamily) styles.fontFamily = s.fontFamily;
  if (s.fontSize) styles.fontSize = formatSideValue(s.fontSize, 'px');
  if (s.fontWeight) styles.fontWeight = s.fontWeight;
  if (s.lineHeight) styles.lineHeight = s.lineHeight;
  if (s.letterSpacing) styles.letterSpacing = formatSideValue(s.letterSpacing, 'px');
  if (s.textAlign) styles.textAlign = s.textAlign;
  if (s.textTransform) styles.textTransform = s.textTransform;
  if (s.textDecoration) styles.textDecoration = s.textDecoration;
  if (s.fontStyle) styles.fontStyle = s.fontStyle;

  // Background & Border
  if (s.backgroundColor) styles.backgroundColor = s.backgroundColor;
  if (s.borderWidth) styles.borderWidth = s.borderWidth;
  if (s.borderStyle && s.borderStyle !== 'none') styles.borderStyle = s.borderStyle;
  if (s.borderColor) styles.borderColor = s.borderColor;
  if (s.borderRadius) styles.borderRadius = s.borderRadius;
  if (s.boxShadow && s.boxShadow !== 'none') styles.boxShadow = s.boxShadow;

  return styles;
}

export function trimWords(content: string, limit?: number, more?: string): string {
  if (!limit || limit <= 0) return content;
  const words = content.trim().split(/\s+/);
  if (words.length <= limit) return content;
  return words.slice(0, limit).join(' ') + (more ? ` ${more}` : '');
}

/**
 * Bricks-inspired Text Widget for BS CMS Page Builder.
 * Features full Content & Style tabs with Layout, Spacing (box model),
 * Typography (family, size, weight, line-height, alignment, colors),
 * Borders, Background, and Link handling.
 */
export const Text: ComponentConfig<TextProps> = {
  label: 'Text',
  fields: {
    settings: {
      type: 'custom',
      label: 'Element Settings',
      render: ({ value, onChange, readOnly }) => (
        <BricksTextInspector
          value={value as TextSettings}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    },
  },
  defaultProps: {
    settings: defaultTextSettings,
  },
  render: ({ id, settings: rawSettings }) => {
    const s: TextSettings = {
      ...defaultTextSettings,
      ...(rawSettings || {}),
    };

    const rawContent = s.text ?? defaultTextSettings.text ?? '';
    const Tag = (s.tag ?? 'p') as React.ElementType;
    const isHtml = /<[a-z][\s\S]*>/i.test(rawContent);

    // Apply word limiting
    const content = trimWords(rawContent, s.wordsLimit, s.readMore);

    const style = computeTextStyles(s);
    const classes = ['bs-text', s.customClass].filter(Boolean).join(' ');

    const innerContent = isHtml ? (
      <span dangerouslySetInnerHTML={{ __html: content }} />
    ) : (
      content
    );

    return (
      <Tag id={id} className={classes} style={style}>
        {s.link ? (
          <a
            href={s.link}
            target={s.linkTarget}
            rel={s.linkTarget === '_blank' ? 'noopener noreferrer' : undefined}
            className="bs-text__link"
          >
            {innerContent}
          </a>
        ) : (
          innerContent
        )}
      </Tag>
    );
  },
};
