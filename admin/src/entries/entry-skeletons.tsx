import type { FC } from 'react';
import { Spinner } from '@bs/ui';

function EntryLoadingView({ label, testId }: { label: string; testId: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      data-testid={testId}
      className="flex min-h-[220px] w-full items-center justify-center gap-2 p-6 text-13 text-foreground-muted"
    >
      <Spinner size={18} role="presentation" />
      <span>{label}…</span>
    </div>
  );
}

export const CollectionsGridSkeleton: FC = () => (
  <EntryLoadingView label="Loading collections" testId="collections-grid-skeleton" />
);

export const PagesTreeSkeleton: FC = () => (
  <EntryLoadingView label="Loading pages tree" testId="pages-tree-skeleton" />
);

export interface EntryEditorSkeletonProps {
  isPage?: boolean;
  isNew?: boolean;
  collectionHandle?: string;
}

export const EntryEditorSkeleton: FC<EntryEditorSkeletonProps> = ({
  collectionHandle = 'entry',
}) => (
  <EntryLoadingView
    label={`Loading ${collectionHandle} editor`}
    testId="entry-editor-skeleton"
  />
);

export const PageDesignerSkeleton: FC = () => (
  <EntryLoadingView label="Loading page builder" testId="page-designer-skeleton" />
);
