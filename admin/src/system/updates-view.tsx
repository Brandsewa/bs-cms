import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Button,
  Card,
  CardContent,
  PageContainer,
  PageHeader,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Spinner,
} from '@bs/ui';
import { ArrowUpCircle, CheckCircle2, ChevronRight } from 'lucide-react';
import { apiClient } from '../lib/api';
import { formatAdminDate } from '../lib/datetime';
import { UpdateInstall } from '../shell/update-install';
import { UPDATE_QUERY_KEY, useUpdateStatus, type UpdateStatus } from '../shell/update-status';
import { ReleaseNotes, countChanges } from './release-notes';

interface Release {
  version: string;
  name: string;
  notes: string;
  url: string;
  download_url: string | null;
  published_at: string | null;
}

interface History {
  current_version: string;
  check_failed: boolean;
  releases: Release[];
}

const HISTORY_KEY = ['system-updates-releases'];

const summary = (release: Release) => {
  const changes = countChanges(release.notes);
  const when = release.published_at ? ` · ${formatAdminDate(release.published_at)}` : '';
  return `${changes} ${changes === 1 ? 'change' : 'changes'}${when}`;
};

const isNewer = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) > 0;

export function UpdatesView() {
  const queryClient = useQueryClient();
  const [checking, setChecking] = useState(false);
  const [selected, setSelected] = useState<Release | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const status = useUpdateStatus();
  const history = useQuery({
    queryKey: HISTORY_KEY,
    queryFn: async () => {
      const res = await apiClient.request<History>('GET', '/system/updates/releases');
      if (!res.ok) throw new Error(res.problem.detail || 'Release history could not be loaded.');
      return res.data;
    },
    retry: false,
  });

  const checkAgain = async () => {
    setChecking(true);
    try {
      const latest = await apiClient.request<UpdateStatus>('GET', '/system/updates?refresh=1');
      if (latest.ok) queryClient.setQueryData(UPDATE_QUERY_KEY, latest.data);
      const list = await apiClient.request<History>('GET', '/system/updates/releases?refresh=1');
      if (list.ok) queryClient.setQueryData(HISTORY_KEY, list.data);
    } finally {
      setChecking(false);
    }
  };

  const data = status.data;
  const latest = data?.latest;
  const available = Boolean(data?.update_available && latest);
  const releases = history.data?.releases ?? [];
  const current = data?.current_version ?? history.data?.current_version ?? '';

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title="Updates"
        description="Keep your CMS up to date and see what changed in each release."
        actions={
          <Button variant="outline" size="sm" loading={checking} onClick={() => void checkAgain()}>
            Check again
          </Button>
        }
      />

      <Card>
        <CardContent className="p-5">
          {status.isPending ? (
            <Spinner />
          ) : !data ? (
            <p role="alert" className="text-13 text-foreground">The update status could not be loaded.</p>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                {available ? (
                  <ArrowUpCircle className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                )}
                <div className="space-y-1">
                  <h2 className="text-16 font-semibold text-foreground">
                    {available ? `Version ${latest!.version} is available` : 'You are up to date'}
                  </h2>
                  <p className="text-13 text-muted-foreground">
                    Installed version {current}
                    {data.checked_at ? ` · Last checked ${formatAdminDate(data.checked_at)}` : ''}
                  </p>
                  {available ? (
                    <p className="text-13 text-muted-foreground">
                      Updating shows visitors a maintenance page for a short while. The database is backed up first.
                    </p>
                  ) : null}
                  {data.check_failed ? (
                    <p className="text-13 text-foreground">The last check could not reach the release server.</p>
                  ) : null}
                </div>
              </div>

              {available ? (
                <UpdateInstall version={latest!.version}>
                  {latest!.download_url ? (
                    <a className="text-12 underline" href={latest!.download_url} rel="noreferrer noopener">
                      Download the release to update by hand
                    </a>
                  ) : null}
                </UpdateInstall>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>

      <section aria-labelledby="release-history" className="space-y-2">
        <h2 id="release-history" className="text-16 font-semibold text-foreground">
          Release history
        </h2>
        {history.isPending ? <Spinner /> : null}
        {history.isError || (history.data?.check_failed && releases.length === 0) ? (
          <p role="alert" className="text-13 text-foreground">
            Release history could not be loaded. Try “Check again” later.
          </p>
        ) : null}
        {history.data && !history.data.check_failed && releases.length === 0 ? (
          <p className="text-13 text-muted-foreground">No releases have been published yet.</p>
        ) : null}

        {releases.length > 0 ? (
          <Card>
            <CardContent className="p-0">
              <ul className="divide-y divide-border">
                {releases.map((release) => (
                  <li key={release.version}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        setSelected(release);
                        setDrawerOpen(true);
                      }}
                      className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-left text-13 font-medium text-foreground cursor-pointer hover:bg-surface-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span>Version {release.version}</span>
                      {release.version === current ? <Badge>Installed</Badge> : null}
                      {isNewer(release.version, current) ? <Badge variant="outline">New</Badge> : null}
                      <span className="ml-auto text-12 font-normal text-muted-foreground">{summary(release)}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}
      </section>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="w-full max-w-none sm:w-[30vw] sm:min-w-[420px] sm:max-w-none">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle>Version {selected.version}</SheetTitle>
                <SheetDescription>{summary(selected)}</SheetDescription>
              </SheetHeader>
              <div
                tabIndex={0}
                role="region"
                aria-label="Release notes"
                className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <ReleaseNotes notes={selected.notes} />
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </PageContainer>
  );
}
