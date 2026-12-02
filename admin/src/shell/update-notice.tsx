import { useNavigate } from '@tanstack/react-router';
import { ArrowUpCircle } from 'lucide-react';
import { useUpdateStatus } from './update-status';

/** Sidebar entry shown to owners and admins when a newer release exists. It opens the Updates page. */
export function UpdateNotice({ collapsed }: { collapsed: boolean }) {
  const navigate = useNavigate();
  const { data } = useUpdateStatus();

  const latest = data?.latest;
  if (!data?.update_available || !latest) return null;

  return (
    <button
      type="button"
      onClick={() => void navigate({ to: '/system/updates' })}
      aria-label={`Update available: version ${latest.version}`}
      title={collapsed ? 'Update available' : undefined}
      data-testid="update-notice"
      className={
        'flex h-8 items-center gap-2.5 rounded-md text-13 font-medium text-foreground transition-colors cursor-pointer ' +
        'hover:bg-surface-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ' +
        (collapsed ? 'mx-auto w-8 justify-center' : 'w-full px-2')
      }
    >
      <ArrowUpCircle className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      {collapsed ? null : <span>Update available</span>}
    </button>
  );
}
