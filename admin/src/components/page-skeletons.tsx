import type { FC } from 'react';
import { Spinner } from '@bs/ui';

function LoadingView({
  label,
  testId,
  title,
  description,
}: {
  label: string;
  testId: string;
  title?: string;
  description?: string;
}) {
  return (
    <div
      role="status"
      aria-label={label}
      data-testid={testId}
      className="flex min-h-[220px] w-full flex-col items-center justify-center gap-1.5 p-6 text-13 text-foreground-muted"
    >
      <div className="flex items-center gap-2">
        <Spinner size={18} role="presentation" />
        <span>{title || `${label}…`}</span>
      </div>
      {description ? <span className="text-12 text-foreground-muted">{description}</span> : null}
    </div>
  );
}

export interface TablePageSkeletonProps {
  title?: string;
  description?: string;
  rows?: number;
  cols?: number;
  showTabs?: boolean;
  showAction?: boolean;
}

export const TablePageSkeleton: FC<TablePageSkeletonProps> = ({ title, description }) => (
  <LoadingView
    label={`Loading ${title || 'content'} table`}
    testId="table-page-skeleton"
    title={title}
    description={description}
  />
);

export interface FormPageSkeletonProps {
  title?: string;
  description?: string;
  cardsCount?: number;
  sections?: number;
  showTabs?: boolean;
}

export const FormPageSkeleton: FC<FormPageSkeletonProps> = ({ title, description }) => (
  <LoadingView
    label={`Loading ${title || 'settings'}`}
    testId="form-page-skeleton"
    title={title}
    description={description}
  />
);

export const MediaGridSkeleton: FC<{ count?: number }> = () => (
  <LoadingView label="Loading media library" testId="media-grid-skeleton" />
);

export const TreePageSkeleton: FC<{ title?: string }> = ({ title = 'Navigation Menus' }) => (
  <LoadingView label={`Loading ${title}`} testId="tree-page-skeleton" title={title} />
);

export const DashboardSkeleton: FC = () => (
  <LoadingView label="Loading dashboard" testId="dashboard-skeleton" />
);
