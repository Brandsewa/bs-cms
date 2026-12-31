import type { ComponentConfig } from '@puckeditor/core';
import { sanitizeRichTextHtml } from '../sanitize.js';
import { RichTextEditor } from './bricks-controls/rich-text-editor.js';

export interface AccordionItem {
  title: string;
  content: string;
}

export type AccordionVariant = 'bordered' | 'separated' | 'minimal' | 'filled' | 'flush';

export interface AccordionProps {
  items: AccordionItem[];
  variant?: AccordionVariant;
  firstOpen: 'yes' | 'no';
  allowMultiple: 'no' | 'yes';
  customClass?: string;
}

function formatAccordionBodyHtml(raw: string): string {
  if (!raw) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) {
    return sanitizeRichTextHtml(raw);
  }
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
}

/**
 * Bricks-aligned Accordion element using native `<details>` / `<summary>`
 * with rich-text content support and multiple style variations, working
 * identically in React and zero-JS static/PHP HTML.
 */
export const Accordion: ComponentConfig<AccordionProps> = {
  label: 'Accordion',
  fields: {
    variant: {
      type: 'select',
      label: 'Style variation',
      options: [
        { label: 'Bordered (Default)', value: 'bordered' },
        { label: 'Separated cards', value: 'separated' },
        { label: 'Minimal underline', value: 'minimal' },
        { label: 'Filled surface', value: 'filled' },
        { label: 'Flush dividers', value: 'flush' },
      ],
    },
    items: {
      type: 'array',
      label: 'Items',
      getItemSummary: (item) => item.title || 'Accordion item',
      arrayFields: {
        title: { type: 'text', label: 'Title' },
        content: {
          type: 'custom',
          label: 'Content',
          render: ({ value, onChange, readOnly }) => (
            <RichTextEditor
              value={typeof value === 'string' ? value : ''}
              onChange={onChange}
              readOnly={readOnly}
              ariaLabel="Accordion item content"
              placeholder="Write rich text, headings, lists, bold, or italic..."
            />
          ),
        },
      },
      defaultItemProps: {
        title: 'Accordion item',
        content: '<p>Add your answer or details here.</p>',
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
  },
  defaultProps: {
    variant: 'bordered',
    items: [
      {
        title: 'What is included?',
        content: '<p>Every plan includes full access to the page builder and static site export.</p>',
      },
      {
        title: 'Can I customize the styling?',
        content: '<p>Yes — choose a style variation above and format answers with <strong>bold</strong>, <em>italic</em>, headings, and lists.</p>',
      },
    ],
    firstOpen: 'yes',
    allowMultiple: 'no',
    customClass: '',
  },
  render: ({ id, items = [], variant = 'bordered', firstOpen = 'yes', allowMultiple = 'no', customClass }) => {
    const className = [
      'bs-accordion',
      `bs-accordion--${variant || 'bordered'}`,
      customClass?.trim(),
    ]
      .filter(Boolean)
      .join(' ');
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
            <div
              className="bs-accordion__body"
              dangerouslySetInnerHTML={{ __html: formatAccordionBodyHtml(item.content || '') }}
            />
          </details>
        ))}
      </div>
    );
  },
};
