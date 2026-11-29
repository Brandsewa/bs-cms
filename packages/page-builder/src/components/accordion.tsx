import type { ComponentConfig } from '@puckeditor/core';

export interface AccordionItem {
  title: string;
  content: string;
}

export interface AccordionProps {
  items: AccordionItem[];
  firstOpen: 'yes' | 'no';
  allowMultiple: 'no' | 'yes';
  customClass?: string;
}

/**
 * Bricks-aligned Accordion element using native `<details>` / `<summary>`
 * so it works identically in React and zero-JS static/PHP HTML.
 */
export const Accordion: ComponentConfig<AccordionProps> = {
  label: 'Accordion',
  fields: {
    items: {
      type: 'array',
      label: 'Items',
      getItemSummary: (item) => item.title || 'Accordion item',
      arrayFields: {
        title: { type: 'text', label: 'Title' },
        content: { type: 'textarea', label: 'Content' },
      },
      defaultItemProps: {
        title: 'Accordion item',
        content: 'Add your answer or details here.',
      },
    },
    firstOpen: {
      type: 'radio',
      label: 'Open first item by default',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'No', value: 'no' },
      ],
    },
    allowMultiple: {
      type: 'radio',
      label: 'Allow multiple open',
      options: [
        { label: 'No (single)', value: 'no' },
        { label: 'Yes', value: 'yes' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
  },
  defaultProps: {
    items: [
      {
        title: 'What is included?',
        content: 'Every plan includes full access to the page builder and static site export.',
      },
      {
        title: 'Can I customize the styling?',
        content: 'Yes, you can adjust typography, spacing, colors, and custom CSS classes.',
      },
    ],
    firstOpen: 'yes',
    allowMultiple: 'no',
    customClass: '',
  },
  render: ({ id, items = [], firstOpen = 'yes', allowMultiple = 'no', customClass }) => {
    const className = ['bs-accordion', customClass?.trim()].filter(Boolean).join(' ');
    const groupName = allowMultiple === 'no' ? id : undefined;

    return (
      <div id={id} className={className}>
        {items.map((item, idx) => (
          <details
            key={idx}
            className="bs-accordion__item"
            name={groupName}
            open={firstOpen === 'yes' && idx === 0}
          >
            <summary className="bs-accordion__header">
              <span>{item.title || `Item ${idx + 1}`}</span>
              <span className="bs-accordion__icon" aria-hidden="true" />
            </summary>
            <div className="bs-accordion__body">{item.content || ''}</div>
          </details>
        ))}
      </div>
    );
  },
};
