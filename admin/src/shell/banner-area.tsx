import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banner, BannerArea, Button } from '@bs/ui';
import { useSession } from '../auth/session-context';

export interface GlobalBannerItem {
  id: string;
  variant: 'info' | 'warning' | 'error' | 'success';
  message: string;
  action?: {
    label: string;
    onClick?: () => void;
    href?: string;
  };
  dismissible?: boolean;
}

export interface ShellBannerAreaProps {
  banners?: GlobalBannerItem[];
  onDismiss?: (id: string) => void;
}

interface AiStatusResponse {
  ai_disabled?: boolean;
  active_grants_count?: number;
  active_ai_tokens_count?: number;
  pending_changes_count?: number;
}

interface FrontendStatusResponse {
  connected?: boolean;
  target_type?: string;
  last_deployment?: {
    status?: string;
    error?: string;
    [key: string]: unknown;
  } | null;
  pending_changes_count?: number;
}

export function ShellBannerArea({ banners: controlledBanners, onDismiss }: ShellBannerAreaProps) {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const { session, hasPermission } = useSession();

  // Only ask for statuses this user may see; otherwise every page load logs 403s.
  // AI status: admins/owners only (AiController). Frontend status: dashboard or settings readers.
  const roleHandles = session?.roleHandles ?? [];
  const isAdmin = roleHandles.includes('owner') || roleHandles.includes('admin');
  const canSeeAiStatus = isAdmin;
  const canSeeFrontendStatus = isAdmin || hasPermission('settings', 'read') || hasPermission('dashboard', 'read');

  // Cached status fetch (1 minute fresh) to eliminate redundant requests across page navigations
  const { data: internalBanners = [] } = useQuery<GlobalBannerItem[]>({
    queryKey: ['shell-banner-status', canSeeAiStatus, canSeeFrontendStatus],
    queryFn: async () => {
      const items: GlobalBannerItem[] = [];

      // 1. Fetch AI status from GET /api/v1/ai/status
      if (canSeeAiStatus) try {
        const aiRes = await fetch('/api/v1/ai/status', {
          headers: { Accept: 'application/json' },
        });
        if (aiRes.ok) {
          const aiData: AiStatusResponse = await aiRes.json();
          if (aiData.ai_disabled) {
            items.push({
              id: 'ai-disabled',
              variant: 'warning',
              message: 'AI integration is disabled (kill-switch activated).',
              action: {
                label: 'Manage in AI Studio',
                href: '/admin/ai',
              },
              dismissible: true,
            });
          } else if (aiData.pending_changes_count && aiData.pending_changes_count > 0) {
            const count = aiData.pending_changes_count;
            items.push({
              id: 'ai-pending',
              variant: 'info',
              message: `${count} AI change${count > 1 ? 's' : ''} pending review and approval.`,
              action: {
                label: 'Review in AI Studio',
                href: '/admin/ai',
              },
              dismissible: true,
            });
          }
        }
      } catch {
        // Non-blocking
      }

      // 2. Fetch frontend deployment status from GET /api/v1/frontend/status
      if (canSeeFrontendStatus) try {
        const feRes = await fetch('/api/v1/frontend/status', {
          headers: { Accept: 'application/json' },
        });
        if (feRes.ok) {
          const feData: FrontendStatusResponse = await feRes.json();
          const isConfigError = (feData.last_deployment?.error || '').toLowerCase().includes('not configured');
          if (feData.connected && feData.last_deployment?.status === 'failed' && !isConfigError) {
            items.push({
              id: 'deploy-failed',
              variant: 'error',
              message: 'The last static site build or deployment failed. Check developer logs.',
              action: {
                label: 'View Developer Logs',
                href: '/admin/developer',
              },
              dismissible: true,
            });
          }
        }
      } catch {
        // Non-blocking
      }

      // 3. Lightweight check for maintenance mode via dedicated /api/v1/system/maintenance endpoint
      try {
        const maintRes = await fetch('/api/v1/system/maintenance', {
          headers: { Accept: 'application/json' },
        });
        if (maintRes.ok) {
          const maintData = await maintRes.json();
          if (maintData.maintenance_mode) {
            items.push({
              id: 'maintenance-mode',
              variant: 'warning',
              message: 'Maintenance mode is active. Public site visitors receive 503 Service Unavailable.',
              dismissible: false,
            });
          }
        }
      } catch {
        // Non-blocking
      }

      return items;
    },
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const activeBanners = (controlledBanners ?? internalBanners).filter(
    (b) => !dismissedIds.has(b.id)
  );

  if (activeBanners.length === 0) {
    return <BannerArea>{null}</BannerArea>;
  }

  const handleDismiss = (id: string) => {
    setDismissedIds((prev) => new Set([...prev, id]));
    onDismiss?.(id);
  };

  return (
    <BannerArea className="px-4 py-2 sm:px-6">
      <div className="space-y-2">
        {activeBanners.map((banner) => (
          <Banner
            key={banner.id}
            variant={banner.variant}
            onDismiss={banner.dismissible !== false ? () => handleDismiss(banner.id) : undefined}
            action={
              banner.action ? (
                banner.action.href ? (
                  <Button variant="outline" size="sm" className="h-6 text-xs px-2" asChild>
                    <a href={banner.action.href}>{banner.action.label}</a>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 text-xs px-2"
                    onClick={banner.action.onClick}
                  >
                    {banner.action.label}
                  </Button>
                )
              ) : undefined
            }
          >
            <span>{banner.message}</span>
          </Banner>
        ))}
      </div>
    </BannerArea>
  );
}
