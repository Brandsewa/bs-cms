import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@bs/ui';
import { ArrowUpCircle } from 'lucide-react';
import { apiClient } from '../lib/api';
import { UpdateInstall } from './update-install';

export interface UpdateStatus {
  current_version: string;
  update_available: boolean;
  check_failed: boolean;
  checked_at: string | null;
  latest: {
    version: string;
    name: string;
    notes: string;
    url: string;
    download_url: string | null;
    published_at: string | null;
  } | null;
}

const QUERY_KEY = ['system-updates'];

/**
 * Sidebar entry shown to owners and admins when a newer release exists.
 * Installing is offered to owners only (see UpdateInstall).
 */
export function UpdateNotice({ collapsed }: { collapsed: boolean }) {
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.request<UpdateStatus>('GET', '/system/updates');
      return res.ok ? res.data : null;
    },
    staleTime: 60 * 60_000,
    retry: false,
  });

  const latest = data?.latest;
  if (!data?.update_available || !latest) return null;

  const checkAgain = async () => {
    setChecking(true);
    try {
      const res = await apiClient.request<UpdateStatus>('GET', '/system/updates?refresh=1');
      if (res.ok) queryClient.setQueryData(QUERY_KEY, res.data);
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{latest.name}</DialogTitle>
            <DialogDescription>
              You have version {data.current_version}. Version {latest.version} is available
              {latest.published_at ? `, released ${new Date(latest.published_at).toLocaleDateString()}` : ''}.
            </DialogDescription>
          </DialogHeader>

          {/* Release notes come from outside the site: shown as plain text, never as HTML. */}
          <div
            tabIndex={0}
            role="region"
            aria-label="Release notes"
            className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-border p-3 text-13 text-foreground"
          >
            {latest.notes.trim() || 'No release notes were published.'}
          </div>

          <p className="text-12 text-muted-foreground">
            Back up your site before updating.
          </p>

          <UpdateInstall version={latest.version} />

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" loading={checking} onClick={() => void checkAgain()}>
              Check again
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <a href={latest.url} target="_blank" rel="noreferrer noopener">
                View release
              </a>
            </Button>
            {latest.download_url ? (
              <Button variant="outline" size="sm" asChild>
                <a href={latest.download_url} rel="noreferrer noopener">
                  Download
                </a>
              </Button>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
