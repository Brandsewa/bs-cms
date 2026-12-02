import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@bs/ui';
import { apiClient } from '../lib/api';
import { StepUpDialog } from '../auth/step-up-dialog';

type Phase = 'idle' | 'confirm' | 'installing' | 'finishing' | 'failed';

const RECOVERY_HINT = 'If the site does not respond, wait three minutes and reload: it restores the previous version itself.';

/** The "Update now" part of the Updates page. Only owners of an install that can update itself see it. */
export function UpdateInstall({ version, children }: { version: string; children?: ReactNode }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState('');
  const [stepUpOpen, setStepUpOpen] = useState(false);

  const { data } = useQuery({
    queryKey: ['system-updates-install'],
    queryFn: async () => {
      const res = await apiClient.request<{ can_install: boolean; reason: string | null }>('GET', '/system/updates/install');
      return res.ok ? res.data : null;
    },
    retry: false,
  });

  const fail = (text: string) => {
    setMessage(text);
    setPhase('failed');
  };

  const install = async () => {
    setPhase('installing');
    try {
      const started = await apiClient.request<{ token: string }>('POST', '/system/updates/apply', { body: { version } });
      if (!started.ok) {
        if (started.status === 403 && /step-up/i.test(started.problem.detail ?? '')) {
          setPhase('confirm');
          setStepUpOpen(true);
          return;
        }
        fail(started.problem.detail || 'The update could not start. Nothing was changed.');
        return;
      }

      // The new code only runs in a new request; the server may need a moment to pick it up.
      setPhase('finishing');
      const token = started.data.token;
      for (let attempt = 1; ; attempt++) {
        const done = await apiClient.request('POST', '/system/updates/finalize', { body: { token } });
        if (done.ok) break;
        if (attempt >= 5 || !/not running yet/i.test(done.problem.detail ?? '')) {
          fail(done.problem.detail || `The update did not finish. ${RECOVERY_HINT}`);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
      window.location.reload();
    } catch {
      fail(`The connection was lost during the update. ${RECOVERY_HINT}`);
    }
  };

  if (!data) return null;
  if (!data.can_install) {
    return (
      <div className="flex max-w-xs flex-col gap-2 sm:items-end sm:text-right">
        <p className="text-12 text-muted-foreground">{data.reason} Download the release and update by hand.</p>
        {children}
      </div>
    );
  }

  const busy = phase === 'installing' || phase === 'finishing';

  return (
    <div className="flex max-w-sm flex-col gap-2 sm:items-end sm:text-right">
      <div className="flex flex-wrap gap-2 sm:justify-end">
        {phase === 'confirm' ? (
          <>
            <Button variant="ghost" size="sm" onClick={() => setPhase('idle')}>
              Cancel
            </Button>
            <Button size="sm" onClick={() => void install()}>
              Install version {version}
            </Button>
          </>
        ) : (
          <Button size="sm" loading={busy} disabled={busy} onClick={() => setPhase('confirm')}>
            Update now
          </Button>
        )}
      </div>
      {phase === 'confirm' ? (
        <p className="text-12 text-foreground">
          The site shows a maintenance page for a short while. The database is backed up first. Keep this tab open.
        </p>
      ) : null}
      <p role="status" className="text-12 text-foreground empty:hidden">
        {phase === 'installing' ? 'Downloading, checking and installing…' : null}
        {phase === 'finishing' ? 'Finishing the update…' : null}
        {phase === 'failed' ? message : null}
      </p>
      {children}
      <StepUpDialog open={stepUpOpen} onOpenChange={setStepUpOpen} onSuccess={() => void install()} />
    </div>
  );
}
