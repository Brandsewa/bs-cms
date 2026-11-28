import type { ComponentConfig } from '@puckeditor/core';

export interface CollectionLoopProps {
  collection: string;
  heading: string;
  limit: number;
  columns: '1' | '2' | '3' | '4';
  sort: string;
  filterFields: string;
  displayFields: string;
  enableSearch: boolean;
  emptyText: string;
}

/**
 * Dynamic listing / query loop block for blogs, directories, catalogs, and custom collections.
 * Server-rendered by PHP `PuckRenderer` and hydrated with live faceted filtering by `embed.js`
 * (`[data-bs-collection]`) over `/api/v1/public/collections/{handle}/entries`.
 */
export const CollectionLoop: ComponentConfig<CollectionLoopProps> = {
  label: 'Collection Loop',
  fields: {
    collection: { type: 'text', label: 'Collection handle' },
    heading: { type: 'text', label: 'Section heading (optional)' },
    limit: { type: 'number', label: 'Max items', min: 1, max: 50 },
    columns: {
      type: 'select',
      label: 'Grid columns',
      options: [
        { label: '1 column', value: '1' },
        { label: '2 columns', value: '2' },
        { label: '3 columns', value: '3' },
        { label: '4 columns', value: '4' },
      ],
    },
    sort: { type: 'text', label: 'Sort (e.g. -published_at, title)' },
    filterFields: {
      type: 'text',
      label: 'Faceted filter fields (comma-separated)',
    },
    displayFields: {
      type: 'text',
      label: 'Card display fields (comma-separated)',
    },
    enableSearch: {
      type: 'radio',
      label: 'Show search bar',
      options: [
        { label: 'Yes', value: true },
        { label: 'No', value: false },
      ],
    },
    emptyText: { type: 'text', label: 'Empty state text' },
  },
  defaultProps: {
    collection: 'posts',
    heading: '',
    limit: 12,
    columns: '3',
    sort: '-published_at',
    filterFields: '',
    displayFields: '',
    enableSearch: true,
    emptyText: 'No matching items found.',
  },
  render: ({
    id,
    collection,
    heading,
    limit,
    columns,
    sort,
    filterFields,
    displayFields,
    enableSearch,
    emptyText,
  }) => {
    const colHandle = (collection || 'posts').trim();
    const safeLimit = Number.isFinite(Number(limit))
      ? Math.min(50, Math.max(1, Number(limit)))
      : 12;
    const cols = ['1', '2', '3', '4'].includes(columns) ? columns : '3';
    const filters = (filterFields || '').trim();
    const fields = (displayFields || '').trim();

    return (
      <section
        id={id}
        className={`bs-collection-loop bs-collection-loop--cols-${cols}`}
        data-bs-collection={colHandle}
        data-bs-limit={String(safeLimit)}
        data-bs-sort={(sort || '-published_at').trim()}
        data-bs-filters={filters}
        data-bs-fields={fields}
        data-bs-search={enableSearch ? '1' : '0'}
        data-bs-empty={emptyText || 'No matching items found.'}
      >
        <div className="bs-collection-loop__inner">
          {heading ? <h2 className="bs-collection-loop__heading">{heading}</h2> : null}
          <div className="bs-collection-loop__controls" data-bs-loop-controls="" />
          <div className="bs-collection-loop__grid" data-bs-loop-grid="">
            <div className="bs-collection-loop__placeholder">
              <p className="bs-collection-loop__placeholder-title">
                Collection Loop: {colHandle}
              </p>
              <p className="bs-collection-loop__placeholder-meta">
                Shows up to {safeLimit} items
                {filters ? ` • Filters: ${filters}` : ''}
                {fields ? ` • Fields: ${fields}` : ''}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  },
};
