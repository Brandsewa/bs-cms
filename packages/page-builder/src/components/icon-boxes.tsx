import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeLinkUrl } from '../url.js';
import { LucideIcon } from './lucide-icon.js';
import { IconPicker } from './bricks-controls/icon-picker.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface IconBoxItem {
  icon: string;
  iconColor?: string;
  title: string;
  description: string;
  buttonLabel?: string;
  buttonUrl?: string;
  buttonTarget?: '_self' | '_blank';
}

export interface IconBoxesProps {
  items: IconBoxItem[];
  columns: number;
  iconPosition: 'top' | 'left';
  customClass?: string;
  settings?: LayoutSettings;
}

/**
 * Zero-JS Icon Boxes grid: each card pairs a Lucide icon, title, description,
 * and optional CTA button link.
 */
export const IconBoxes: ComponentConfig<IconBoxesProps> = {
  label: 'Icon Boxes',
  fields: {
    items: {
      type: 'array',
      label: 'Boxes',
      getItemSummary: (item) => item.title || 'Icon box',
      arrayFields: {
        icon: {
          type: 'custom',
          label: 'Icon',
          render: ({ value, onChange, readOnly }) => (
            <IconPicker
              value={typeof value === 'string' ? value : 'sparkles'}
              onChange={onChange}
              readOnly={readOnly}
            />
          ),
        },
        iconColor: { type: 'text', label: 'Icon color (optional)', placeholder: '#1e3d2b' },
        title: { type: 'text', label: 'Title' },
        description: { type: 'textarea', label: 'Description' },
        buttonLabel: { type: 'text', label: 'Button label (optional)' },
        buttonUrl: { type: 'text', label: 'Button URL (optional)', placeholder: '/features' },
        buttonTarget: {
          type: 'select',
          label: 'Button target',
          options: [
            { label: 'Same tab (_self)', value: '_self' },
            { label: 'New tab (_blank)', value: '_blank' },
          ],
        },
      },
      defaultItemProps: {
        icon: 'sparkles',
        iconColor: '',
        title: 'Feature title',
        description: 'Short, clear description of this feature or benefit.',
        buttonLabel: 'Learn more',
        buttonUrl: '#',
        buttonTarget: '_self',
      },
    },
    columns: {
      type: 'select',
      label: 'Columns (desktop)',
      options: [
        { label: '1 column', value: 1 },
        { label: '2 columns', value: 2 },
        { label: '3 columns', value: 3 },
        { label: '4 columns', value: 4 },
      ],
    },
    iconPosition: {
      type: 'radio',
      label: 'Icon position',
      options: [
        { label: 'Top', value: 'top' },
        { label: 'Left', value: 'left' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
    settings: widgetStyleField,
  },
  defaultProps: {
    items: [
      {
        icon: 'zap',
        iconColor: '',
        title: 'Fast by default',
        description: 'Zero-bloat HTML and CSS built for instant page loads.',
        buttonLabel: 'Explore',
        buttonUrl: '#',
        buttonTarget: '_self',
      },
      {
        icon: 'shield-check',
        iconColor: '',
        title: 'Accessible',
        description: 'Semantic landmarks, keyboard navigation, and clear focus states.',
        buttonLabel: 'Learn more',
        buttonUrl: '#',
        buttonTarget: '_self',
      },
      {
        icon: 'layers',
        iconColor: '',
        title: 'Composable',
        description: 'Combine cleanly with sections, containers, and responsive grids.',
        buttonLabel: 'Get started',
        buttonUrl: '#',
        buttonTarget: '_self',
      },
    ],
    columns: 3,
    iconPosition: 'top',
    customClass: '',
    settings: {},
  },
  render: ({ id, items = [], columns = 3, iconPosition = 'top', customClass, settings }) => {
    const cols = Math.max(1, Math.min(4, Number(columns) || 3));
    const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);
    const className = [
      'bs-icon-boxes',
      `bs-icon-boxes--${iconPosition}`,
      customClass?.trim(),
      extraClass,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        id={rootId}
        className={className}
        style={{ ...rootStyle, '--bs-icon-boxes-cols': String(cols) } as React.CSSProperties}
      >
        {items.map((item, idx) => {
          const safeUrl = item.buttonUrl && isSafeLinkUrl(item.buttonUrl) ? item.buttonUrl.trim() : '';
          const showBtn = Boolean(item.buttonLabel?.trim() && safeUrl);
          return (
            <article key={idx} className="bs-icon-box">
              <div
                className="bs-icon-box__icon"
                style={item.iconColor ? { color: item.iconColor } : undefined}
                aria-hidden="true"
              >
                <LucideIcon name={item.icon || 'sparkles'} size={24} />
              </div>
              <div className="bs-icon-box__body">
                {item.title && <h3 className="bs-icon-box__title">{item.title}</h3>}
                {item.description && <p className="bs-icon-box__text">{item.description}</p>}
                {showBtn && (
                  <div className="bs-icon-box__actions">
                    <a
                      href={safeUrl}
                      className="bs-button bs-button--outline bs-button--sm"
                      target={item.buttonTarget === '_blank' ? '_blank' : undefined}
                      rel={item.buttonTarget === '_blank' ? 'noopener noreferrer' : undefined}
                    >
                      {item.buttonLabel}
                    </a>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    );
  },
};
