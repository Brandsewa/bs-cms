import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeLinkUrl, isSafeMediaUrl } from '../url.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface LogoProps {
  lightSrc: string;
  darkSrc?: string;
  alt: string;
  link?: string;
  linkTarget?: '_self' | '_blank';
  width?: string;
  height?: string;
  maxWidth?: string;
  align: 'left' | 'center' | 'right';
  customClass?: string;
  settings?: LayoutSettings;
}

function normalizeCssDimension(val?: string): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return /^[0-9]+(\.[0-9]+)?$/.test(trimmed) ? `${trimmed}px` : trimmed;
}

function toIntAttr(val?: string): number | undefined {
  if (!val) return undefined;
  const m = val.trim().match(/^([0-9]+)(?:px)?$/i);
  if (!m?.[1]) return undefined;
  const n = parseInt(m[1], 10);
  return n > 0 ? n : undefined;
}

/**
 * Lightweight Logo widget with native `<picture>` dark-mode switching
 * (`prefers-color-scheme: dark`) and explicit width/height controls.
 */
export const Logo: ComponentConfig<LogoProps> = {
  label: 'Logo',
  fields: {
    lightSrc: { type: 'text', label: 'Light mode logo URL', placeholder: 'https://… or /uploads/logo.svg' },
    darkSrc: { type: 'text', label: 'Dark mode logo URL (optional)', placeholder: 'https://… or /uploads/logo-dark.svg' },
    alt: { type: 'text', label: 'Alt text', placeholder: 'Brand name' },
    link: { type: 'text', label: 'Link URL (optional)', placeholder: '/' },
    linkTarget: {
      type: 'select',
      label: 'Link target',
      options: [
        { label: 'Same tab (_self)', value: '_self' },
        { label: 'New tab (_blank)', value: '_blank' },
      ],
    },
    width: { type: 'text', label: 'Width', placeholder: '160px or auto' },
    height: { type: 'text', label: 'Height', placeholder: '40px or auto' },
    maxWidth: { type: 'text', label: 'Max width (optional)', placeholder: '240px' },
    align: {
      type: 'select',
      label: 'Alignment',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
    settings: widgetStyleField,
  },
  defaultProps: {
    lightSrc: '',
    darkSrc: '',
    alt: 'Site logo',
    link: '/',
    linkTarget: '_self',
    width: '160px',
    height: 'auto',
    maxWidth: '',
    align: 'left',
    customClass: '',
    settings: {},
  },
  render: ({
    id,
    lightSrc = '',
    darkSrc = '',
    alt = 'Site logo',
    link = '',
    linkTarget = '_self',
    width = '160px',
    height = 'auto',
    maxWidth = '',
    align = 'left',
    customClass,
    settings,
  }) => {
    const safeLight = lightSrc && isSafeMediaUrl(lightSrc) ? lightSrc.trim() : '';
    const safeDark = darkSrc && isSafeMediaUrl(darkSrc) ? darkSrc.trim() : '';
    const safeLink = link && isSafeLinkUrl(link) ? link.trim() : '';
    const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);

    const className = ['bs-logo', `bs-logo--${align}`, customClass?.trim(), extraClass].filter(Boolean).join(' ');

    if (!safeLight) {
      return (
        <div id={rootId} className={className} style={rootStyle}>
          <span className="bs-logo__placeholder" style={{ fontSize: '0.875rem', opacity: 0.65 }}>
            Logo (set Light mode logo URL)
          </span>
        </div>
      );
    }

    const imgStyle: React.CSSProperties = {
      width: normalizeCssDimension(width) || 'auto',
      height: normalizeCssDimension(height) || 'auto',
      maxWidth: normalizeCssDimension(maxWidth) || '100%',
      objectFit: 'contain',
    };

    const picture = (
      <picture className="bs-logo__picture">
        {safeDark && <source srcSet={safeDark} media="(prefers-color-scheme: dark)" />}
        <img
          className="bs-logo__img"
          src={safeLight}
          alt={alt || 'Site logo'}
          width={toIntAttr(width)}
          height={toIntAttr(height)}
          style={imgStyle}
          decoding="async"
        />
      </picture>
    );

    return (
      <div id={rootId} className={className} style={rootStyle}>
        {safeLink ? (
          <a
            href={safeLink}
            className="bs-logo__link"
            target={linkTarget === '_blank' ? '_blank' : undefined}
            rel={linkTarget === '_blank' ? 'noopener noreferrer' : undefined}
          >
            {picture}
          </a>
        ) : (
          picture
        )}
      </div>
    );
  },
};
