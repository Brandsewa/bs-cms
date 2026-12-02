import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  Card,
  CardContent,
  PageContainer,
  PageHeader,
  Spinner,
} from '@bs/ui';
import { ArrowUpCircle, CheckCircle2 } from 'lucide-react';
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

const isNewer = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) > 0;

export function UpdatesView() {
  const queryClient = useQueryClient();
  const [checking, setChecking] = useState(false);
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
        <CardContent className="space-y-4 p-5">
          {status.isPending ? (
            <Spinner />
          ) : !data ? (
            <p role="alert" className="text-13 text-foreground">The update status could not be loaded.</p>
          ) : (
            <>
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
                  {data.check_failed ? (
                    <p className="text-13 text-foreground">The last check could not reach the release server.</p>
                  ) : null}
                </div>
              </div>

              {available ? (
                <div className="space-y-3 border-t border-border pt-4">
                  <p className="text-13 text-muted-foreground">
                    Updating shows visitors a maintenance page for a short while. The database is backed up first.
                  </p>
                  <UpdateInstall version={latest!.version} />
                  {latest!.download_url ? (
                    <a className="text-13 underline" href={latest!.download_url} rel="noreferrer noopener">
                      Download the release to update by hand
                    </a>
                  ) : null}
                </div>
              ) : null}
            </>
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
            <CardContent className="px-5 py-0">
              <Accordion type="multiple" defaultValue={releases.slice(0, 1).map((r) => r.version)}>
                {releases.map((release) => {
                  const changes = countChanges(release.notes);
                  return (
                    <AccordionItem key={release.version} value={release.version} className="last:border-b-0">
                      <AccordionTrigger>
                        <span className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                          <span>Version {release.version}</span>
                          {release.version === current ? <Badge>Installed</Badge> : null}
                          {isNewer(release.version, current) ? <Badge variant="outline">New</Badge> : null}
                          <span className="ml-auto text-12 font-normal text-muted-foreground">
                            {changes} {changes === 1 ? 'change' : 'changes'}
                            {release.published_at ? ` · ${formatAdminDate(release.published_at)}` : ''}
                          </span>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent>
                        <ReleaseNotes notes={release.notes} />
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </CardContent>
          </Card>
        ) : null}
      </section>
    </PageContainer>
  );
}
