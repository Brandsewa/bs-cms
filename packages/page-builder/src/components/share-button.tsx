import { useState } from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeLinkUrl } from '../url.js';
import { LucideIcon } from './lucide-icon.js';
import { IconPicker } from './bricks-controls/icon-picker.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface ShareButtonProps {
  label: string;
  icon: string;
  shareTitle?: string;
  shareText?: string;
  shareUrl?: string;
  variant: 'solid' | 'outline' | 'ghost';
  customClass?: string;
  settings?: LayoutSettings;
}

/**
 * Native Web Share API button (`navigator.share`) with clipboard-copy fallback
 * and polite `aria-live` status feedback.
 */
export const ShareButton: ComponentConfig<ShareButtonProps> = {
  label: 'Web Share Button',
  fields: {
    label: { type: 'text', label: 'Button label' },
    icon: {
      type: 'custom',
      label: 'Icon',
      render: ({ value, onChange, readOnly }) => (
        <IconPicker
          value={typeof value === 'string' ? value : 'share-2'}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    },
    shareTitle: { type: 'text', label: 'Share title (optional, defaults to page title)' },
    shareText: { type: 'text', label: 'Share text (optional)' },
    shareUrl: { type: 'text', label: 'Share URL (optional, defaults to current page)' },
    variant: {
      type: 'select',
      label: 'Style',
      options: [
        { label: 'Solid', value: 'solid' },
        { label: 'Outline', value: 'outline' },
        { label: 'Ghost', value: 'ghost' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
    settings: widgetStyleField,
  },
  defaultProps: {
    label: 'Share',
    icon: 'share-2',
    shareTitle: '',
    shareText: '',
    shareUrl: '',
    variant: 'outline',
    customClass: '',
    settings: {},
  },
  render: (props) => <ShareButtonRenderer {...props} />,
};

function ShareButtonRenderer({
  id,
  label = 'Share',
  icon = 'share-2',
  shareTitle = '',
  shareText = '',
  shareUrl = '',
  variant = 'outline',
  customClass,
  settings,
}: ShareButtonProps & { id: string }) {
  const [status, setStatus] = useState('');
  const safeUrl = shareUrl && isSafeLinkUrl(shareUrl) ? shareUrl.trim() : '';
  const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);
  const className = ['bs-share-wrap', customClass?.trim(), extraClass].filter(Boolean).join(' ');

  const handleClick = async () => {
    const targetUrl = safeUrl || (typeof window !== 'undefined' ? window.location.href : '');
    const targetTitle = shareTitle || (typeof document !== 'undefined' ? document.title : '');
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: targetTitle,
          text: shareText || undefined,
          url: targetUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(targetUrl);
      setStatus('Link copied!');
      setTimeout(() => setStatus(''), 2500);
    }
  };

  return (
    <div id={rootId} className={className} style={rootStyle}>
      <button
        type="button"
        className={`bs-share-btn bs-share-btn--${variant}`}
        data-bs-share=""
        data-share-title={shareTitle || undefined}
        data-share-text={shareText || undefined}
        data-share-url={safeUrl || undefined}
        onClick={handleClick}
      >
        {icon && <LucideIcon name={icon} size={18} aria-hidden="true" />}
        <span>{label || 'Share'}</span>
        <span className="bs-share-btn__status" aria-live="polite">
          {status}
        </span>
      </button>
    </div>
  );
}
