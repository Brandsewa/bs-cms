import type React from 'react';
import type { ComponentConfig, Field } from '@puckeditor/core';
import { isSafeLinkUrl, isSafeMediaUrl } from '../url.js';
import {
  BricksImageInspector,
  defaultImageSettings,
  type ImageSettings,
} from './bricks-controls/image-inspector.js';

/** Props contract for the Bricks-aligned `ImageBlock` (mirrored by PHP `PuckRenderer`). */
export interface ImageBlockProps {
  src: string;
  settings?: ImageSettings;
  // Legacy flat props preserved for backwards compatibility
  alt?: string;
  caption?: string;
  link?: string;
  aspectRatio?: string;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none';
  width?: string;
  height?: string;
  borderRadius?: string;
  customClass?: string;
}

/** Default field for `ImageBlock.src` when no custom image picker is injected. */
export const defaultImageField: Field<string> = {
  type: 'text',
  label: 'Image URL',
  placeholder: 'https://…',
};

function formatSide(val?: string, unit = 'px'): string | undefined {
  if (!val && val !== '0') return undefined;
  const t = String(val).trim();
  if (!t) return undefined;
  return /^[0-9.-]+$/.test(t) ? `${t}${unit}` : t;
}

/**
 * Bricks-aligned Image element (`figure`/`div` with Content & Style tabs:
 * alt, caption, lazy/eager, stretch, overlay, link-to, aspect-ratio, object-fit,
 * object-position, spacing, border-radius, shadow, opacity, and CSS filters).
 */
export const ImageBlock: ComponentConfig<ImageBlockProps> = {
  label: 'Image',
  fields: {
    src: defaultImageField,
    settings: {
      type: 'custom',
      label: 'Image Settings',
      render: ({ value, onChange }) => (
        <BricksImageInspector
          value={value || defaultImageSettings}
          onChange={onChange}
        />
      ),
    },
  },
  defaultProps: {
    src: '',
    settings: defaultImageSettings,
  },
  render: ({ id, src, settings, ...legacy }) => {
    const s = settings || {};
    const safeSrc = isSafeMediaUrl(src) ? src : '';
    const alt = s.alt ?? legacy.alt ?? '';
    const caption = s.captionType === 'none' ? '' : (s.caption ?? legacy.caption ?? '');
    const fetchPriority = s.fetchPriority || '';
    const loading = fetchPriority === 'high' ? 'eager' : (s.loading || 'lazy');
    const decoding = fetchPriority === 'high' ? undefined : 'async';
    const Tag = (s.tag === 'div' ? 'div' : 'figure') as 'figure' | 'div';
    const rawW = s.width || legacy.width;
    const rawH = s.height || legacy.height;
    const htmlWidth = rawW && /^\d+(px)?$/.test(rawW.trim()) ? parseInt(rawW, 10) : undefined;
    const htmlHeight = rawH && /^\d+(px)?$/.test(rawH.trim()) ? parseInt(rawH, 10) : undefined;

    let resolvedLink = '';
    if (s.linkType === 'media') {
      resolvedLink = safeSrc;
    } else if (s.linkType === 'url' && s.linkUrl && isSafeLinkUrl(s.linkUrl)) {
      resolvedLink = s.linkUrl;
    } else if (!s.linkType && legacy.link && isSafeLinkUrl(legacy.link)) {
      resolvedLink = legacy.link;
    }

    const wrapperStyle: React.CSSProperties = {
      ...(s.stretch ? { width: '100%' } : {}),
      ...(s.margin?.top ? { marginTop: formatSide(s.margin.top, s.margin.unit || 'px') } : {}),
      ...(s.margin?.right ? { marginRight: formatSide(s.margin.right, s.margin.unit || 'px') } : {}),
      ...(s.margin?.bottom ? { marginBottom: formatSide(s.margin.bottom, s.margin.unit || 'px') } : {}),
      ...(s.margin?.left ? { marginLeft: formatSide(s.margin.left, s.margin.unit || 'px') } : {}),
      ...(s.padding?.top ? { paddingTop: formatSide(s.padding.top, s.padding.unit || 'px') } : {}),
      ...(s.padding?.right ? { paddingRight: formatSide(s.padding.right, s.padding.unit || 'px') } : {}),
      ...(s.padding?.bottom ? { paddingBottom: formatSide(s.padding.bottom, s.padding.unit || 'px') } : {}),
      ...(s.padding?.left ? { paddingLeft: formatSide(s.padding.left, s.padding.unit || 'px') } : {}),
    };

    const imgStyle: React.CSSProperties = {
      ...(s.aspectRatio || legacy.aspectRatio ? { aspectRatio: s.aspectRatio || legacy.aspectRatio } : {}),
      ...(s.objectFit || legacy.objectFit ? { objectFit: (s.objectFit || legacy.objectFit) as React.CSSProperties['objectFit'] } : {}),
      ...(s.objectPosition ? { objectPosition: s.objectPosition } : {}),
      ...(s.stretch ? { width: '100%' } : (s.width || legacy.width ? { width: s.width || legacy.width } : {})),
      ...(s.maxWidth ? { maxWidth: s.maxWidth } : {}),
      ...(s.height || legacy.height ? { height: s.height || legacy.height } : {}),
      ...(s.borderRadius || legacy.borderRadius ? { borderRadius: s.borderRadius || legacy.borderRadius } : {}),
      ...(s.boxShadow && s.boxShadow !== 'none' ? { boxShadow: s.boxShadow } : {}),
      ...(s.opacity ? { opacity: Number(s.opacity) } : {}),
      ...(s.cssFilter ? { filter: s.cssFilter } : {}),
    };

    const imgEl = safeSrc ? (
      <img
        className="bs-image__img"
        src={safeSrc}
        alt={alt}
        title={s.showTitle && s.titleAttr ? s.titleAttr : undefined}
        loading={loading}
        decoding={decoding}
        width={htmlWidth}
        height={htmlHeight}
        srcSet={s.srcSet?.trim() || undefined}
        sizes={s.sizes?.trim() || undefined}
        fetchPriority={fetchPriority || undefined}
        style={Object.keys(imgStyle).length > 0 ? imgStyle : undefined}
      />
    ) : null;

    const customClass = s.customClass || legacy.customClass || '';

    return (
      <Tag
        id={id}
        className={`bs-image${customClass ? ` ${customClass}` : ''}`}
        style={Object.keys(wrapperStyle).length > 0 ? wrapperStyle : undefined}
      >
        {imgEl && resolvedLink ? (
          <a
            href={resolvedLink}
            target={s.linkTarget === '_blank' ? '_blank' : undefined}
            rel={s.linkTarget === '_blank' ? 'noopener noreferrer' : undefined}
          >
            {imgEl}
          </a>
        ) : (
          imgEl
        )}
        {caption ? <figcaption className="bs-image__caption">{caption}</figcaption> : null}
      </Tag>
    );
  },
};
