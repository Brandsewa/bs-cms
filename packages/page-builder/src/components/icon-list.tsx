import type { ComponentConfig } from '@puckeditor/core';
import { LucideIcon } from './lucide-icon.js';
import { IconPicker } from './bricks-controls/icon-picker.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface IconListItem {
  icon: string;
  title: string;
  text?: string;
  infoBoxText?: string;
  infoBoxMode?: 'inline' | 'collapsible';
  infoBoxLabel?: string;
}

export interface IconListProps {
  items: IconListItem[];
  layout: 'vertical' | 'grid';
  divided: 'yes' | 'no';
  iconColor?: string;
  customClass?: string;
  settings?: LayoutSettings;
}

/**
 * Zero-JS semantic Icon List with optional inline or native `<details>`
 * collapsible info box per item.
 */
export const IconList: ComponentConfig<IconListProps> = {
  label: 'Icon List',
  fields: {
    items: {
      type: 'array',
      label: 'List items',
      getItemSummary: (item) => item.title || 'List item',
      arrayFields: {
        icon: {
          type: 'custom',
          label: 'Icon',
          render: ({ value, onChange, readOnly }) => (
            <IconPicker
              value={typeof value === 'string' ? value : 'check-circle'}
              onChange={onChange}
              readOnly={readOnly}
            />
          ),
        },
        title: { type: 'text', label: 'Title' },
        text: { type: 'textarea', label: 'Text (optional)' },
        infoBoxText: { type: 'textarea', label: 'Info box text (optional)' },
        infoBoxMode: {
          type: 'radio',
          label: 'Info box display',
          options: [
            { label: 'Always visible', value: 'inline' },
            { label: 'Collapsible', value: 'collapsible' },
          ],
        },
        infoBoxLabel: { type: 'text', label: 'Collapsible label', placeholder: 'More info' },
      },
      defaultItemProps: {
        icon: 'check-circle',
        title: 'List item title',
        text: 'Supporting details for this item.',
        infoBoxText: '',
        infoBoxMode: 'inline',
        infoBoxLabel: 'More info',
      },
    },
    layout: {
      type: 'radio',
      label: 'Layout',
      options: [
        { label: 'Vertical', value: 'vertical' },
        { label: '2-column grid', value: 'grid' },
      ],
    },
    divided: {
      type: 'radio',
      label: 'Show dividers',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'No', value: 'no' },
      ],
    },
    iconColor: { type: 'text', label: 'Icon color (optional)', placeholder: '#1e3d2b' },
    customClass: { type: 'text', label: 'Custom CSS class' },
    settings: widgetStyleField,
  },
  defaultProps: {
    items: [
      {
        icon: 'check-circle',
        title: 'Included in every plan',
        text: 'Full access to the visual page builder and live PHP rendering.',
        infoBoxText: 'No build step required for content updates.',
        infoBoxMode: 'inline',
        infoBoxLabel: 'More info',
      },
      {
        icon: 'info',
        title: 'Optional expandable note',
        text: 'Use collapsible info boxes for secondary details.',
        infoBoxText: 'Powered by native HTML <details> with zero JavaScript.',
        infoBoxMode: 'collapsible',
        infoBoxLabel: 'View technical note',
      },
    ],
    layout: 'vertical',
    divided: 'yes',
    iconColor: '',
    customClass: '',
    settings: {},
  },
  render: ({ id, items = [], layout = 'vertical', divided = 'yes', iconColor, customClass, settings }) => {
    const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);
    const className = [
      'bs-icon-list',
      layout === 'grid' ? 'bs-icon-list--grid' : undefined,
      divided === 'yes' ? 'bs-icon-list--divided' : undefined,
      customClass?.trim(),
      extraClass,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <ul id={rootId} className={className} style={rootStyle}>
        {items.map((item, idx) => (
          <li key={idx} className="bs-icon-list__item">
            <span
              className="bs-icon-list__icon"
              style={iconColor ? { color: iconColor } : undefined}
              aria-hidden="true"
            >
              <LucideIcon name={item.icon || 'check-circle'} size={20} />
            </span>
            <div className="bs-icon-list__content">
              {item.title && <span className="bs-icon-list__title">{item.title}</span>}
              {item.text && <p className="bs-icon-list__text">{item.text}</p>}
              {item.infoBoxText &&
                (item.infoBoxMode === 'collapsible' ? (
                  <details className="bs-icon-list__info-toggle">
                    <summary>{item.infoBoxLabel || 'More info'}</summary>
                    <div className="bs-icon-list__info">{item.infoBoxText}</div>
                  </details>
                ) : (
                  <aside className="bs-icon-list__info">{item.infoBoxText}</aside>
                ))}
            </div>
          </li>
        ))}
      </ul>
    );
  },
};
