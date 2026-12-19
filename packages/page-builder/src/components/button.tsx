import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeLinkUrl } from '../url.js';
import { LucideIcon } from './lucide-icon.js';
import { IconPicker } from './bricks-controls/icon-picker.js';

export interface ButtonProps {
  text: string;
  link: string;
  linkTarget: '_self' | '_blank';
  style: 'primary' | 'secondary' | 'outline' | 'ghost';
  size: 'sm' | 'md' | 'lg';
  align: 'left' | 'center' | 'right' | 'full';
  icon?: string;
  iconPosition?: 'left' | 'right';
  // Colors
  backgroundColor?: string;
  textColor?: string;
  // Hover states
  hoverBackgroundColor?: string;
  hoverTextColor?: string;
  hoverBorderColor?: string;
  // Typography
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  letterSpacing?: string;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  // Border & Radius
  borderWidth?: string;
  borderStyle?: 'none' | 'solid' | 'dashed' | 'dotted';
  borderColor?: string;
  borderRadius?: string;
  // Spacing & Dimensions
  padding?: string;
  width?: string;
  minWidth?: string;
  height?: string;
  // Shadow
  boxShadow?: string;
  customClass?: string;
}

/**
 * Bricks-aligned Button element with full controls for background, text color,
 * typography, font weight, border, radius, padding, dimensions, hover states,
 * and box shadow.
 */
export const Button: ComponentConfig<ButtonProps> = {
  label: 'Button',
  fields: {
    text: { type: 'text', label: 'Text' },
    link: { type: 'text', label: 'Link URL', placeholder: 'https://… or /contact' },
    linkTarget: {
      type: 'select',
      label: 'Link target',
      options: [
        { label: 'Same tab (_self)', value: '_self' },
        { label: 'New tab (_blank)', value: '_blank' },
      ],
    },
    style: {
      type: 'select',
      label: 'Style preset',
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
        { label: 'Outline', value: 'outline' },
        { label: 'Ghost', value: 'ghost' },
      ],
    },
    size: {
      type: 'select',
      label: 'Size',
      options: [
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
      ],
    },
    align: {
      type: 'select',
      label: 'Alignment',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
        { label: 'Full width', value: 'full' },
      ],
    },
    icon: {
      type: 'custom',
      label: 'Icon (optional)',
      render: ({ value, onChange, readOnly }) => (
        <IconPicker
          value={typeof value === 'string' ? value : ''}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    },
    iconPosition: {
      type: 'select',
      label: 'Icon position',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
      ],
    },
    backgroundColor: { type: 'text', label: 'Background color', placeholder: '#1e3d2b' },
    textColor: { type: 'text', label: 'Text color', placeholder: '#ffffff' },
    hoverBackgroundColor: { type: 'text', label: 'Hover background', placeholder: '#152b1e' },
    hoverTextColor: { type: 'text', label: 'Hover text color', placeholder: '#ffffff' },
    hoverBorderColor: { type: 'text', label: 'Hover border color', placeholder: '#152b1e' },
    fontFamily: {
      type: 'select',
      label: 'Font family',
      options: [
        { label: 'Default (Inherit)', value: '' },
        { label: 'DM Sans', value: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
        { label: 'Fira Sans', value: "'Fira Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
        { label: 'Inter', value: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif' },
        { label: 'Playfair Display', value: '"Playfair Display", Georgia, serif' },
        { label: 'System Sans', value: 'ui-sans-serif, system-ui, -apple-system, sans-serif' },
        { label: 'Editorial Serif', value: 'Georgia, Cambria, "Times New Roman", serif' },
      ],
    },
    fontSize: { type: 'text', label: 'Font size', placeholder: 'e.g. 15px or 1rem' },
    fontWeight: {
      type: 'select',
      label: 'Font weight',
      options: [
        { label: 'Default (600)', value: '' },
        { label: '300 Light', value: '300' },
        { label: '400 Regular', value: '400' },
        { label: '500 Medium', value: '500' },
        { label: '600 SemiBold', value: '600' },
        { label: '700 Bold', value: '700' },
        { label: '800 ExtraBold', value: '800' },
        { label: '900 Black', value: '900' },
      ],
    },
    letterSpacing: { type: 'text', label: 'Letter spacing', placeholder: 'e.g. 0.02em' },
    textTransform: {
      type: 'select',
      label: 'Text transform',
      options: [
        { label: 'None', value: 'none' },
        { label: 'UPPERCASE', value: 'uppercase' },
        { label: 'lowercase', value: 'lowercase' },
        { label: 'Capitalize', value: 'capitalize' },
      ],
    },
    borderWidth: { type: 'text', label: 'Border width', placeholder: 'e.g. 1px' },
    borderStyle: {
      type: 'select',
      label: 'Border style',
      options: [
        { label: 'Default', value: '' },
        { label: 'None', value: 'none' },
        { label: 'Solid', value: 'solid' },
        { label: 'Dashed', value: 'dashed' },
        { label: 'Dotted', value: 'dotted' },
      ],
    },
    borderColor: { type: 'text', label: 'Border color', placeholder: '#1e3d2b' },
    borderRadius: { type: 'text', label: 'Border radius', placeholder: '6px' },
    padding: { type: 'text', label: 'Padding', placeholder: 'e.g. 12px 24px' },
    width: { type: 'text', label: 'Width', placeholder: 'auto or 200px or 100%' },
    minWidth: { type: 'text', label: 'Min width', placeholder: 'e.g. 140px' },
    height: { type: 'text', label: 'Height', placeholder: 'auto or 48px' },
    boxShadow: {
      type: 'select',
      label: 'Box shadow',
      options: [
        { label: 'None', value: '' },
        { label: 'Small', value: '0 1px 2px 0 rgba(0, 0, 0, 0.08)' },
        { label: 'Medium', value: '0 4px 6px -1px rgba(0, 0, 0, 0.12), 0 2px 4px -2px rgba(0, 0, 0, 0.08)' },
        { label: 'Large', value: '0 10px 15px -3px rgba(0, 0, 0, 0.15), 0 4px 6px -4px rgba(0, 0, 0, 0.1)' },
        { label: 'Glow', value: '0 0 0 4px rgba(30, 61, 43, 0.2)' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
  },
  defaultProps: {
    text: 'Click here',
    link: '#',
    linkTarget: '_self',
    style: 'primary',
    size: 'md',
    align: 'left',
    icon: '',
    iconPosition: 'left',
    backgroundColor: '',
    textColor: '',
    hoverBackgroundColor: '',
    hoverTextColor: '',
    hoverBorderColor: '',
    fontFamily: '',
    fontSize: '',
    fontWeight: '',
    letterSpacing: '',
    textTransform: 'none',
    borderWidth: '',
    borderStyle: undefined,
    borderColor: '',
    borderRadius: '',
    padding: '',
    width: '',
    minWidth: '',
    height: '',
    boxShadow: '',
    customClass: '',
  },
  render: ({
    id,
    text,
    link,
    linkTarget,
    style = 'primary',
    size = 'md',
    align = 'left',
    icon,
    iconPosition = 'left',
    backgroundColor,
    textColor,
    hoverBackgroundColor,
    hoverTextColor,
    hoverBorderColor,
    fontFamily,
    fontSize,
    fontWeight,
    letterSpacing,
    textTransform,
    borderWidth,
    borderStyle,
    borderColor,
    borderRadius,
    padding,
    width,
    minWidth,
    height,
    boxShadow,
    customClass,
  }) => {
    const safeLink = link && isSafeLinkUrl(link) ? link : '#';
    const isBlank = linkTarget === '_blank';
    const wrapClass = [
      'bs-button-wrap',
      `bs-button-wrap--${align}`,
      customClass?.trim(),
    ]
      .filter(Boolean)
      .join(' ');
    const btnClass = [
      'bs-button',
      `bs-button--${style}`,
      `bs-button--${size}`,
      hoverBackgroundColor?.trim() ? 'bs-button--has-hover-bg' : '',
      hoverTextColor?.trim() ? 'bs-button--has-hover-color' : '',
      hoverBorderColor?.trim() ? 'bs-button--has-hover-border' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const inlineStyle: React.CSSProperties & Record<string, string> = {};
    if (backgroundColor?.trim()) inlineStyle.backgroundColor = backgroundColor.trim();
    if (textColor?.trim()) inlineStyle.color = textColor.trim();
    if (hoverBackgroundColor?.trim()) inlineStyle['--bs-btn-hover-bg'] = hoverBackgroundColor.trim();
    if (hoverTextColor?.trim()) inlineStyle['--bs-btn-hover-color'] = hoverTextColor.trim();
    if (hoverBorderColor?.trim()) inlineStyle['--bs-btn-hover-border'] = hoverBorderColor.trim();
    if (fontFamily?.trim()) inlineStyle.fontFamily = fontFamily.trim();
    if (fontSize?.trim()) inlineStyle.fontSize = fontSize.trim();
    if (fontWeight?.trim()) inlineStyle.fontWeight = fontWeight.trim();
    if (letterSpacing?.trim()) inlineStyle.letterSpacing = letterSpacing.trim();
    if (textTransform && textTransform !== 'none') inlineStyle.textTransform = textTransform;
    if (borderWidth?.trim()) inlineStyle.borderWidth = borderWidth.trim();
    if (borderStyle) inlineStyle.borderStyle = borderStyle;
    if (borderColor?.trim()) inlineStyle.borderColor = borderColor.trim();
    if (borderRadius?.trim()) inlineStyle.borderRadius = borderRadius.trim();
    if (padding?.trim()) inlineStyle.padding = padding.trim();
    if (width?.trim()) inlineStyle.width = width.trim();
    if (minWidth?.trim()) inlineStyle.minWidth = minWidth.trim();
    if (height?.trim()) inlineStyle.height = height.trim();
    if (boxShadow?.trim()) inlineStyle.boxShadow = boxShadow.trim();

    const iconEl = icon?.trim() ? (
      <LucideIcon name={icon.trim()} size={size === 'sm' ? 14 : size === 'lg' ? 18 : 16} />
    ) : null;

    return (
      <div id={id} className={wrapClass}>
        <a
          href={safeLink}
          target={isBlank ? '_blank' : undefined}
          rel={isBlank ? 'noopener noreferrer' : undefined}
          className={btnClass}
          style={inlineStyle}
        >
          {iconPosition !== 'right' ? iconEl : null}
          <span>{text || 'Click here'}</span>
          {iconPosition === 'right' ? iconEl : null}
        </a>
      </div>
    );
  },
};
