import type { ComponentConfig } from '@puckeditor/core';

export type DynamicFieldSource =
  | 'entry.title'
  | 'entry.summary'
  | 'entry.body'
  | 'entry.published_at'
  | 'entry.reading_time'
  | 'entry.author'
  | 'entry.categories'
  | 'custom';

export interface DynamicFieldProps {
  source: DynamicFieldSource;
  fieldKey: string;
  tag: 'h1' | 'h2' | 'h3' | 'p' | 'div' | 'span';
  fallback: string;
}

/**
 * Schema-bound dynamic data field for reusable Templates.
 * In the Puck editor it previews a clear binding badge; on the live PHP site
 * `PuckRenderer` resolves the bound entry field with zero extra SQL queries.
 */
export const DynamicField: ComponentConfig<DynamicFieldProps> = {
  label: 'Dynamic Field',
  fields: {
    source: {
      type: 'select',
      label: 'Data Source',
      options: [
        { label: 'Entry Title', value: 'entry.title' },
        { label: 'Entry Summary / Excerpt', value: 'entry.summary' },
        { label: 'Entry Body (Rich Text)', value: 'entry.body' },
        { label: 'Published Date', value: 'entry.published_at' },
        { label: 'Reading Time', value: 'entry.reading_time' },
        { label: 'Author Name', value: 'entry.author' },
        { label: 'Categories', value: 'entry.categories' },
        { label: 'Custom Field Key', value: 'custom' },
      ],
    },
    fieldKey: { type: 'text', label: 'Custom field key (if source = Custom)' },
    tag: {
      type: 'select',
      label: 'HTML Tag',
      options: [
        { label: 'H1', value: 'h1' },
        { label: 'H2', value: 'h2' },
        { label: 'H3', value: 'h3' },
        { label: 'Paragraph', value: 'p' },
        { label: 'Div', value: 'div' },
        { label: 'Span', value: 'span' },
      ],
    },
    fallback: { type: 'text', label: 'Fallback / Preview text' },
  },
  defaultProps: {
    source: 'entry.title',
    fieldKey: '',
    tag: 'h1',
    fallback: 'Dynamic Entry Title',
  },
  render: ({ id, source, fieldKey, tag, fallback }) => {
    const Tag = tag || 'div';
    const token = source === 'custom' && fieldKey ? `entry.data.${fieldKey}` : source;
    return (
      <Tag id={id} className="bs-dynamic-field" data-bs-bind={token}>
        {fallback || `{{${token}}}`}
      </Tag>
    );
  },
};
