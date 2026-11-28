import type { ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  Breadcrumbs,
  PageContainer,
  PageHeader,
  type PageNavItem,
} from '@bs/ui';

export type SettingsTabId =
  | 'general'
  | 'email'
  | 'email-log'
  | 'security'
  | 'tokens'
  | 'webhooks'
  | 'publishing'
  | 'ai'
  | 'notifications';

export interface SettingsLayoutProps {
  activeTab: SettingsTabId;
  children: ReactNode;
}

export function SettingsLayout({ activeTab, children }: SettingsLayoutProps) {
  const navigate = useNavigate();

  const navItems: PageNavItem[] = [
    { id: 'general', label: 'General' },
    { id: 'security', label: 'Security' },
    { id: 'tokens', label: 'API Tokens' },
    { id: 'publishing', label: 'Publishing' },
    { id: 'webhooks', label: 'Webhooks' },
    { id: 'email', label: 'Email' },
    { id: 'email-log', label: 'Email Log' },
    { id: 'ai', label: 'AI Connections' },
    { id: 'notifications', label: 'Notifications' },
  ];

  const handleTabChange = (tabId: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    navigate({ to: `/settings/${tabId}` as any });
  };

  const breadcrumbs = [
    { label: 'Admin', href: '/admin/' },
    { label: 'Settings', href: '/admin/settings/general' },
    {
      label: navItems.find((item) => item.id === activeTab)?.label || 'General',
    },
  ];

  return (
    <PageContainer width="full" className="space-y-5">
      <div className="space-y-1.5">
        <Breadcrumbs items={breadcrumbs} className="text-12" />
        <PageHeader
          title="Workspace Settings"
          description="Configure site metadata, authentication policies, API credentials, webhooks, publishing pipelines, and AI governance."
        />
      </div>

      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <nav
          aria-label="Settings sections"
          className="flex shrink-0 gap-1 overflow-x-auto pb-1 md:w-48 md:flex-col md:overflow-visible md:pb-0 lg:w-52"
        >
          {navItems.map((item) => {
            const isActive = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={
                  isActive
                    ? 'whitespace-nowrap rounded-md bg-surface-200 px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground shadow-xs transition-colors'
                    : 'whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-[13px] text-foreground-light transition-colors hover:bg-surface-200/70 hover:text-foreground'
                }
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </PageContainer>
  );
}
