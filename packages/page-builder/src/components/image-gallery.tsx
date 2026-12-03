import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeLinkUrl, isSafeMediaUrl } from '../url.js';
import { CarouselShell } from './carousel-shell.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface GalleryItem {
  src: string;
  alt?: string;
  caption?: string;
  link?: string;
}

export interface ImageGalleryProps {
  items: GalleryItem[];
  layout: 'grid' | 'carousel';
  columns: number;
  aspectRatio: string;
  gap: string;
  enableLightbox: 'yes' | 'no';
  showArrows: 'yes' | 'no';
  showDots: 'yes' | 'no';
  customClass?: string;
  settings?: LayoutSettings;
}

/**
 * Image Gallery supporting both CSS Grid and CSS Scroll Snap Carousel modes,
 * with an optional native `<dialog>` lightbox.
 */
export const ImageGallery: ComponentConfig<ImageGalleryProps> = {
  label: 'Image Gallery',
  fields: {
    items: {
      type: 'array',
      label: 'Images',
      getItemSummary: (item, i) => item.alt || item.caption || `Image ${(i ?? 0) + 1}`,
      arrayFields: {
        src: { type: 'text', label: 'Image URL', placeholder: 'https://…' },
        alt: { type: 'text', label: 'Alt text' },
        caption: { type: 'text', label: 'Caption (optional)' },
        link: { type: 'text', label: 'Link URL (optional, ignored if lightbox is on)' },
      },
      defaultItemProps: {
        src: '',
        alt: 'Gallery image',
        caption: '',
        link: '',
      },
    },
    layout: {
      type: 'radio',
      label: 'Layout mode',
      options: [
        { label: 'Grid', value: 'grid' },
        { label: 'Carousel', value: 'carousel' },
      ],
    },
    columns: {
      type: 'select',
      label: 'Columns / Slides per view',
      options: [
        { label: '1', value: 1 },
        { label: '2', value: 2 },
        { label: '3', value: 3 },
        { label: '4', value: 4 },
      ],
    },
    aspectRatio: {
      type: 'select',
      label: 'Aspect ratio',
      options: [
        { label: '4:3', value: '4 / 3' },
        { label: '16:9', value: '16 / 9' },
        { label: '1:1 (Square)', value: '1 / 1' },
        { label: '3:4 (Portrait)', value: '3 / 4' },
      ],
    },
    gap: { type: 'text', label: 'Gap', placeholder: '1rem' },
    enableLightbox: {
      type: 'radio',
      label: 'Enable lightbox',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'No', value: 'no' },
      ],
    },
    showArrows: {
      type: 'radio',
      label: 'Carousel arrows',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'No', value: 'no' },
      ],
    },
    showDots: {
      type: 'radio',
      label: 'Carousel dots',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'No', value: 'no' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
    settings: widgetStyleField,
  },
  defaultProps: {
    items: [
      { src: '', alt: 'Gallery image 1', caption: '', link: '' },
      { src: '', alt: 'Gallery image 2', caption: '', link: '' },
      { src: '', alt: 'Gallery image 3', caption: '', link: '' },
    ],
    layout: 'grid',
    columns: 3,
    aspectRatio: '4 / 3',
    gap: '1rem',
    enableLightbox: 'yes',
    showArrows: 'yes',
    showDots: 'yes',
    customClass: '',
    settings: {},
  },
  render: ({
    id,
    items = [],
    layout = 'grid',
    columns = 3,
    aspectRatio = '4 / 3',
    gap = '1rem',
    enableLightbox = 'yes',
    showArrows = 'yes',
    showDots = 'yes',
    customClass,
    settings,
  }) => {
    const cols = Math.max(1, Math.min(4, Number(columns) || 3));
    const validItems = items.filter((it) => isSafeMediaUrl(it.src));
    const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);
    const className = ['bs-gallery', `bs-gallery--${layout}`, customClass?.trim(), extraClass]
      .filter(Boolean)
      .join(' ');

    if (validItems.length === 0) {
      return (
        <div id={rootId} className={className} style={rootStyle}>
          <span style={{ fontSize: '0.875rem', opacity: 0.65 }}>
            Image Gallery (add image URLs)
          </span>
        </div>
      );
    }

    const renderFigure = (item: GalleryItem, idx: number, isCarousel: boolean) => {
      const safeSrc = item.src.trim();
      const safeLink = item.link && isSafeLinkUrl(item.link) ? item.link.trim() : '';
      const img = (
        <img
          className="bs-gallery__img"
          src={safeSrc}
          alt={item.alt || ''}
          loading="lazy"
          decoding="async"
        />
      );

      let mediaNode: React.ReactNode = img;
      if (enableLightbox === 'yes') {
        mediaNode = (
          <button
            type="button"
            className="bs-gallery__trigger"
            data-bs-lightbox-src={safeSrc}
            data-bs-lightbox-alt={item.alt || ''}
            data-bs-lightbox-caption={item.caption || ''}
            aria-label={item.alt ? `View ${item.alt}` : `View image ${idx + 1}`}
          >
            {img}
          </button>
        );
      } else if (safeLink) {
        mediaNode = (
          <a href={safeLink} className="bs-gallery__trigger">
            {img}
          </a>
        );
      }

      return (
        <figure
          key={idx}
          className={isCarousel ? 'bs-carousel__slide bs-gallery__item' : 'bs-gallery__item'}
          role={isCarousel ? 'group' : undefined}
          aria-roledescription={isCarousel ? 'slide' : undefined}
          aria-label={isCarousel ? `${idx + 1} of ${validItems.length}` : undefined}
          data-bs-slide={isCarousel ? '' : undefined}
        >
          {mediaNode}
          {item.caption && <figcaption className="bs-gallery__caption">{item.caption}</figcaption>}
        </figure>
      );
    };

    const sharedStyle = {
      ...rootStyle,
      '--bs-gallery-ratio': aspectRatio || '4 / 3',
      '--bs-gallery-gap': gap || '1rem',
      '--bs-gallery-cols': String(cols),
      '--bs-gallery-cols-tablet': String(Math.min(cols, 2)),
      '--bs-gallery-cols-mobile': '1',
    } as React.CSSProperties;

    if (layout === 'carousel') {
      return (
        <CarouselShell
          id={rootId}
          label="Image gallery"
          slideCount={validItems.length}
          slidesPerView={cols}
          gap={gap || '1rem'}
          showArrows={showArrows === 'yes'}
          showDots={showDots === 'yes'}
          className={className}
          style={sharedStyle}
        >
          {validItems.map((item, idx) => renderFigure(item, idx, true))}
        </CarouselShell>
      );
    }

    return (
      <div id={rootId} className={className} style={sharedStyle}>
        <div className="bs-gallery__grid">
          {validItems.map((item, idx) => renderFigure(item, idx, false))}
        </div>
      </div>
    );
  },
};
