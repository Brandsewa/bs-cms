import { useState } from 'react';
import type { ComponentConfig } from '@puckeditor/core';

export interface TabItem {
  title: string;
  content: string;
}

export interface TabsProps {
  items: TabItem[];
  orientation: 'horizontal' | 'vertical';
  defaultTab: number;
  customClass?: string;
}

function TabsRenderer({
  id,
  items = [],
  orientation = 'horizontal',
  defaultTab = 0,
  customClass,
}: TabsProps & { id: string }) {
  const safeDefault =
    items.length > 0 && defaultTab >= 0 && defaultTab < items.length ? defaultTab : 0;
  const [activeIndex, setActiveIndex] = useState<number>(safeDefault);

  const currentIndex =
    activeIndex >= 0 && activeIndex < items.length ? activeIndex : 0;

  const className = [
    'bs-tabs',
    `bs-tabs--${orientation}`,
    customClass?.trim(),
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div id={id} className={className} data-bs-tabs={id}>
      <div
        className="bs-tabs__list"
        role="tablist"
        aria-orientation={orientation}
      >
        {items.map((item, idx) => {
          const isActive = idx === currentIndex;
          const tabId = `${id}-tab-${idx}`;
          const panelId = `${id}-panel-${idx}`;
          return (
            <button
              key={idx}
              id={tabId}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={panelId}
              tabIndex={isActive ? 0 : -1}
              className={`bs-tabs__tab${isActive ? ' is-active' : ''}`}
              onClick={() => setActiveIndex(idx)}
            >
              {item.title || `Tab ${idx + 1}`}
            </button>
          );
        })}
      </div>

      <div className="bs-tabs__panels">
        {items.map((item, idx) => {
          const isActive = idx === currentIndex;
          const tabId = `${id}-tab-${idx}`;
          const panelId = `${id}-panel-${idx}`;
          return (
            <div
              key={idx}
              id={panelId}
              role="tabpanel"
              aria-labelledby={tabId}
              hidden={!isActive}
              className={`bs-tabs__panel${isActive ? ' is-active' : ''}`}
            >
              {item.content || ''}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Bricks-aligned Tabs element with accessible ARIA tablist/tabpanel roles
 * and horizontal/vertical orientation.
 */
export const Tabs: ComponentConfig<TabsProps> = {
  label: 'Tabs',
  fields: {
    items: {
      type: 'array',
      label: 'Tabs',
      getItemSummary: (item) => item.title || 'Tab item',
      arrayFields: {
        title: { type: 'text', label: 'Tab title' },
        content: { type: 'textarea', label: 'Tab content' },
      },
      defaultItemProps: {
        title: 'Tab title',
        content: 'Tab content goes here.',
      },
    },
    orientation: {
      type: 'select',
      label: 'Orientation',
      options: [
        { label: 'Horizontal', value: 'horizontal' },
        { label: 'Vertical', value: 'vertical' },
      ],
    },
    defaultTab: {
      type: 'number',
      label: 'Default active tab (0-based index)',
      min: 0,
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
  },
  defaultProps: {
    items: [
      { title: 'Overview', content: 'Summarize the key highlights in this first tab.' },
      { title: 'Specifications', content: 'List technical details or requirements here.' },
    ],
    orientation: 'horizontal',
    defaultTab: 0,
    customClass: '',
  },
  render: (props) => <TabsRenderer {...props} />,
};
