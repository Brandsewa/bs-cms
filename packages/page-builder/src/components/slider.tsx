import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeLinkUrl, isSafeMediaUrl } from '../url.js';
import { CarouselShell } from './carousel-shell.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface SliderSlide {
  image: string;
  alt?: string;
  title?: string;
  caption?: string;
  link?: string;
  linkTarget?: '_self' | '_blank';
}

export type SliderTextPosition =
  | 'below'
  | 'above'
  | 'overlay-top'
  | 'overlay-center'
  | 'overlay-bottom'
  | 'left'
  | 'right'
  | 'hidden';

export type SliderTextAlign = 'left' | 'center' | 'right';

export interface SliderProps {
  slides: SliderSlide[];
  slidesPerView: number;
  aspectRatio: string;
  height?: string;
  objectFit: 'cover' | 'contain';
  backgroundColor?: string;
  textPosition?: SliderTextPosition;
  textAlign?: SliderTextAlign;
  gap: string;
  autoplay: 'no' | 'yes';
  intervalMs: number;
  showArrows: 'yes' | 'no';
  showDots: 'yes' | 'no';
  customClass?: string;
  settings?: LayoutSettings;
}

const VALID_TEXT_POSITIONS: ReadonlySet<string> = new Set([
  'below',
  'above',
  'overlay-top',
  'overlay-center',
  'overlay-bottom',
  'left',
  'right',
  'hidden',
]);

const VALID_TEXT_ALIGNS: ReadonlySet<string> = new Set(['left', 'center', 'right']);

const DEFAULT_SLIDER_HEIGHT = '120px';

/**
 * Reusable Slider element built on the shared CSS Scroll Snap `CarouselShell`.
 * Supports multiple configurable slides with Media Library images, optional
 * captions/links, and responsive slides-per-view.
 */
export const Slider: ComponentConfig<SliderProps> = {
  label: 'Slider',
  fields: {
    slides: {
      type: 'array',
      label: 'Slides',
      getItemSummary: (s) => s.title || s.alt || 'Slide',
      arrayFields: {
        image: { type: 'text', label: 'Image URL', placeholder: 'https://…' },
        alt: { type: 'text', label: 'Alt text' },
        title: { type: 'text', label: 'Title (optional)' },
        caption: { type: 'textarea', label: 'Caption (optional)' },
        link: { type: 'text', label: 'Link URL (optional)', placeholder: 'https://… or /page' },
        linkTarget: {
          type: 'select',
          label: 'Link target',
          options: [
            { label: 'Same tab (_self)', value: '_self' },
            { label: 'New tab (_blank)', value: '_blank' },
          ],
        },
      },
      defaultItemProps: {
        image: '',
        alt: '',
        title: '',
        caption: '',
        link: '',
        linkTarget: '_self',
      },
    },
    slidesPerView: {
      type: 'select',
      label: 'Slides per view',
      options: [
        { label: '1', value: 1 },
        { label: '2', value: 2 },
        { label: '3', value: 3 },
        { label: '4', value: 4 },
        { label: '5', value: 5 },
        { label: '6', value: 6 },
      ],
    },
    aspectRatio: {
      type: 'select',
      label: 'Aspect ratio',
      options: [
        { label: '16:9 (Widescreen)', value: '16 / 9' },
        { label: '4:3 (Standard)', value: '4 / 3' },
        { label: '3:2 (Photo)', value: '3 / 2' },
        { label: '1:1 (Square)', value: '1 / 1' },
        { label: '21:9 (Ultrawide)', value: '21 / 9' },
        { label: 'Auto (image height)', value: 'auto' },
      ],
    },
    height: {
      type: 'text',
      label: 'Slide height (optional)',
      placeholder: '120px (e.g. 80px, 120px, 320px — overrides aspect ratio)',
    },
    objectFit: {
      type: 'radio',
      label: 'Image fit',
      options: [
        { label: 'Cover', value: 'cover' },
        { label: 'Contain', value: 'contain' },
      ],
    },
    backgroundColor: {
      type: 'text',
      label: 'Slide background (optional)',
      placeholder: 'e.g. transparent or #ffffff',
    },
    textPosition: {
      type: 'select',
      label: 'Text position',
      options: [
        { label: 'Below image', value: 'below' },
        { label: 'Above image', value: 'above' },
        { label: 'Overlay — Top', value: 'overlay-top' },
        { label: 'Overlay — Center', value: 'overlay-center' },
        { label: 'Overlay — Bottom', value: 'overlay-bottom' },
        { label: 'Left of image', value: 'left' },
        { label: 'Right of image', value: 'right' },
        { label: 'Hidden', value: 'hidden' },
      ],
    },
    textAlign: {
      type: 'radio',
      label: 'Text alignment',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
    },
    gap: { type: 'text', label: 'Gap between slides', placeholder: '16px' },
    autoplay: {
      type: 'radio',
      label: 'Autoplay',
      options: [
        { label: 'Off', value: 'no' },
        { label: 'On', value: 'yes' },
      ],
    },
    intervalMs: { type: 'number', label: 'Autoplay interval (ms)', min: 2000, max: 15000 },
    showArrows: {
      type: 'radio',
      label: 'Show arrows',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'No', value: 'no' },
      ],
    },
    showDots: {
      type: 'radio',
      label: 'Show dots',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'No', value: 'no' },
      ],
    },
    customClass: { type: 'text', label: 'Custom CSS class' },
    settings: widgetStyleField,
  },
  defaultProps: {
    slides: [
      { image: '', alt: 'Slide 1', title: 'Slide 1', caption: '', link: '', linkTarget: '_self' },
      { image: '', alt: 'Slide 2', title: 'Slide 2', caption: '', link: '', linkTarget: '_self' },
      { image: '', alt: 'Slide 3', title: 'Slide 3', caption: '', link: '', linkTarget: '_self' },
    ],
    slidesPerView: 5,
    aspectRatio: 'auto',
    height: DEFAULT_SLIDER_HEIGHT,
    objectFit: 'contain',
    backgroundColor: 'transparent',
    textPosition: 'hidden',
    textAlign: 'center',
    gap: '24px',
    autoplay: 'no',
    intervalMs: 5000,
    showArrows: 'no',
    showDots: 'no',
    customClass: '',
    settings: {},
  },
  render: ({
    id,
    slides = [],
    slidesPerView = 1,
    aspectRatio = 'auto',
    height = '',
    objectFit = 'contain',
    backgroundColor = '',
    textPosition = 'hidden',
    textAlign = 'center',
    gap = '16px',
    autoplay = 'no',
    intervalMs = 5000,
    showArrows = 'yes',
    showDots = 'yes',
    customClass,
    settings,
  }) => {
    const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);
    const trimmedRatio = aspectRatio?.trim() || 'auto';
    const trimmedHeight = height?.trim() || '';
    const resolvedHeight =
      trimmedHeight || (trimmedRatio === 'auto' ? DEFAULT_SLIDER_HEIGHT : '');
    const resolvedFit: 'cover' | 'contain' = objectFit === 'cover' ? 'cover' : 'contain';
    const trimmedBg = backgroundColor?.trim() || '';
    const resolvedTextPosition: SliderTextPosition = VALID_TEXT_POSITIONS.has(textPosition)
      ? (textPosition as SliderTextPosition)
      : 'hidden';
    const resolvedTextAlign: SliderTextAlign = VALID_TEXT_ALIGNS.has(textAlign)
      ? (textAlign as SliderTextAlign)
      : 'center';
    const isOverlay = resolvedTextPosition.startsWith('overlay-');
    const className = [
      'bs-slider',
      `bs-slider--text-${resolvedTextPosition}`,
      `bs-slider--fit-${resolvedFit}`,
      resolvedHeight ? 'bs-slider--fixed-height' : '',
      customClass?.trim(),
      extraClass,
    ]
      .filter(Boolean)
      .join(' ');
    const total = slides.length;
    const spv = Math.max(1, Math.min(6, Number(slidesPerView) || 1));

    const sliderStyle: Record<string, string | number | undefined> = {
      ...(rootStyle as Record<string, string | number | undefined>),
      '--bs-slider-ratio': trimmedRatio,
      '--bs-slider-fit': resolvedFit,
      '--bs-slider-text-align': resolvedTextAlign,
    };
    if (resolvedHeight) {
      sliderStyle['--bs-slider-height'] = resolvedHeight;
    }
    if (trimmedBg) {
      sliderStyle['--bs-slider-bg'] = trimmedBg;
      sliderStyle['--bs-slider-media-bg'] = trimmedBg;
    }

    return (
      <CarouselShell
        id={rootId}
        label="Image slider"
        slideCount={total}
        slidesPerView={spv}
        gap={gap || '16px'}
        showArrows={showArrows === 'yes'}
        showDots={showDots === 'yes'}
        autoplay={autoplay === 'yes'}
        intervalMs={intervalMs || 5000}
        className={className}
        style={sliderStyle as React.CSSProperties}
      >
        {slides.map((slide, idx) => {
          const safeImg = isSafeMediaUrl(slide.image) ? slide.image.trim() : '';
          const safeLink = slide.link && isSafeLinkUrl(slide.link) ? slide.link.trim() : '';
          const hasText =
            resolvedTextPosition !== 'hidden' &&
            Boolean(slide.title?.trim() || slide.caption?.trim());

          const media = safeImg ? (
            <img
              className="bs-slider__img"
              src={safeImg}
              alt={slide.alt || slide.title || ''}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          ) : (
            <div className="bs-slider__placeholder" aria-hidden="true">
              Slide {idx + 1}
            </div>
          );

          const meta = hasText ? (
            <figcaption
              className={
                isOverlay ? 'bs-slider__meta bs-slider__meta--overlay' : 'bs-slider__meta'
              }
            >
              {slide.title?.trim() && <div className="bs-slider__title">{slide.title}</div>}
              {slide.caption?.trim() && <p className="bs-slider__caption">{slide.caption}</p>}
            </figcaption>
          ) : null;

          const body = isOverlay ? (
            <div className="bs-slider__media">
              {media}
              {meta}
            </div>
          ) : (
            <>
              <div className="bs-slider__media">{media}</div>
              {meta}
            </>
          );

          return (
            <figure
              key={idx}
              className="bs-carousel__slide bs-slider__slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${total}`}
              data-bs-slide=""
            >
              {safeLink ? (
                <a
                  href={safeLink}
                  className="bs-slider__link"
                  target={slide.linkTarget === '_blank' ? '_blank' : undefined}
                  rel={slide.linkTarget === '_blank' ? 'noopener noreferrer' : undefined}
                >
                  {body}
                </a>
              ) : (
                body
              )}
            </figure>
          );
        })}
      </CarouselShell>
    );
  },
};
