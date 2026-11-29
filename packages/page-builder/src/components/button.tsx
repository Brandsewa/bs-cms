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
  backgroundColor?: string;
  textColor?: string;
  borderRadius?: string;
  customClass?: string;
}

/**
 * Bricks-aligned Button element with essential content, style preset, size,
 * alignment, optional Lucide icon, and color/radius overrides.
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
      label: 'Style',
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
    backgroundColor: { type: 'text', label: 'Background color (optional)', placeholder: '#1e3d2b' },
    textColor: { type: 'text', label: 'Text color (optional)', placeholder: '#ffffff' },
    borderRadius: { type: 'text', label: 'Border radius (optional)', placeholder: '6px' },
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
    borderRadius: '',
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
    borderRadius,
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
    const btnClass = `bs-button bs-button--${style} bs-button--${size}`;

    const inlineStyle: React.CSSProperties = {};
    if (backgroundColor?.trim()) inlineStyle.backgroundColor = backgroundColor.trim();
    if (textColor?.trim()) inlineStyle.color = textColor.trim();
    if (borderRadius?.trim()) inlineStyle.borderRadius = borderRadius.trim();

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
