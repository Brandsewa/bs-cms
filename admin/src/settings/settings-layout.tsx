import type { ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  Bell,
  Globe,
  History,
  KeyRound,
  Mail,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Webhook,
  type LucideIcon,
} from 'lucide-react';
import {
  Breadcrumbs,
  PageContainer,
  PageHeader,
} from '@bs/ui';

export type SettingsTabId =
  | 'general'
  | 'seo'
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

  const navItems: Array<{ id: SettingsTabId; label: string; icon: LucideIcon }> = [
    { id: 'general', label: 'General', icon: SlidersHorizontal },
    { id: 'seo', label: 'SEO & Social', icon: Globe },
    { id: 'security', label: 'Security', icon: ShieldCheck },
    { id: 'tokens', label: 'API Tokens', icon: KeyRound },
    { id: 'publishing', label: 'Publishing', icon: Send },
    { id: 'webhooks', label: 'Webhooks', icon: Webhook },
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'email-log', label: 'Email Log', icon: History },
    { id: 'ai', label: 'AI Connections', icon: Sparkles },
    { id: 'notifications', label: 'Notifications', icon: Bell },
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
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={
                  isActive
                    ? 'flex items-center gap-2 whitespace-nowrap rounded-md bg-surface-200 px-2.5 py-1.5 text-left text-[13px] font-medium text-foreground shadow-xs transition-colors'
                    : 'flex items-center gap-2 whitespace-nowrap rounded-md px-2.5 py-1.5 text-left text-[13px] text-foreground-light transition-colors hover:bg-surface-200/70 hover:text-foreground'
                }
              >
                <Icon className={isActive ? 'h-4 w-4 shrink-0 text-primary' : 'h-4 w-4 shrink-0 text-foreground-lighter'} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </PageContainer>
  );
}
