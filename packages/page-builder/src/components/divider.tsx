import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { BrxColorPicker } from './bricks-controls/brx-color-picker.js';

export interface DividerProps {
  style: 'solid' | 'dashed' | 'dotted' | 'double';
  color: string;
  thickness: string;
  width: string;
  align: 'left' | 'center' | 'right';
  spacing: string;
  customClass?: string;
}

/**
 * Bricks-aligned Divider element (`<hr>`) with essential style, color,
 * thickness, width, alignment, and vertical spacing controls.
 */
export const Divider: ComponentConfig<DividerProps> = {
  label: 'Divider',
  fields: {
    style: {
      type: 'select',
      label: 'Line style',
      options: [
        { label: 'Solid', value: 'solid' },
        { label: 'Dashed', value: 'dashed' },
        { label: 'Dotted', value: 'dotted' },
        { label: 'Double', value: 'double' },
      ],
    },
    color: {
      type: 'custom',
      label: 'Color',
      render: ({ value, onChange, readOnly }) => (
        <BrxColorPicker
          value={typeof value === 'string' ? value : ''}
          onChange={onChange}
          placeholder="#e2e8f0"
          ariaLabel="Divider color"
          disabled={readOnly}
        />
      ),
    },
    thickness: { type: 'text', label: 'Thickness', placeholder: '1px' },
    width: { type: 'text', label: 'Width', placeholder: '100% or 120px' },
    align: {
      type: 'select',
      label: 'Alignment',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
    },
    spacing: { type: 'text', label: 'Vertical spacing', placeholder: '0' },
  },
  defaultProps: {
    style: 'solid',
    color: '#e2e8f0',
    thickness: '1px',
    width: '100%',
    align: 'center',
    spacing: '0',
    customClass: '',
  },
  render: ({
    id,
    style = 'solid',
    color = '#e2e8f0',
    thickness = '1px',
    width = '100%',
    align = 'center',
    spacing = '24px',
    customClass,
  }) => {
    const wrapClass = ['bs-divider', `bs-divider--${align}`, customClass?.trim()]
      .filter(Boolean)
      .join(' ');

    const wrapStyle: React.CSSProperties = {};
    if (spacing?.trim()) {
      wrapStyle.paddingTop = spacing.trim();
      wrapStyle.paddingBottom = spacing.trim();
    }

    const lineStyle: React.CSSProperties = {
      borderTopStyle: style,
      borderTopWidth: thickness?.trim() || '1px',
      borderTopColor: color?.trim() || '#e2e8f0',
      width: width?.trim() || '100%',
    };

    return (
      <div id={id} className={wrapClass} style={wrapStyle}>
        <hr className="bs-divider__line" style={lineStyle} />
      </div>
    );
  },
};
