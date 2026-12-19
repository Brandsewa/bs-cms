import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeLinkUrl, isSafeMediaUrl } from '../url.js';
import { CarouselShell } from './carousel-shell.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface HeroSlide {
  image: string;
  alt?: string;
  overlayColor?: string;
  heading: string;
  subheading?: string;
  buttonLabel?: string;
  buttonUrl?: string;
  buttonTarget?: '_self' | '_blank';
}

export interface HeroSliderProps {
  slides: HeroSlide[];
  height: string;
  autoplay: 'no' | 'yes';
  intervalMs: number;
  showArrows: 'yes' | 'no';
  showDots: 'yes' | 'no';
  customClass?: string;
  settings?: LayoutSettings;
}

/**
 * Lightweight Hero Slider using CSS Scroll Snap + shared `CarouselShell`.
 * First slide loads eagerly with `fetchPriority="high"` for optimal LCP.
 */
export const HeroSlider: ComponentConfig<HeroSliderProps> = {
  label: 'Hero Slider',
  fields: {
    slides: {
      type: 'array',
      label: 'Slides',
      getItemSummary: (s) => s.heading || 'Hero slide',
      arrayFields: {
        image: { type: 'text', label: 'Background image URL', placeholder: 'https://…' },
        alt: { type: 'text', label: 'Image alt text' },
        overlayColor: { type: 'text', label: 'Overlay color (optional)', placeholder: 'e.g. rgba(15, 23, 42, 0.45)' },
        heading: { type: 'text', label: 'Heading' },
        subheading: { type: 'textarea', label: 'Subheading' },
        buttonLabel: { type: 'text', label: 'Button label (optional)' },
        buttonUrl: { type: 'text', label: 'Button URL (optional)' },
        buttonTarget: {
          type: 'select',
          label: 'Button target',
          options: [
            { label: 'Same tab (_self)', value: '_self' },
            { label: 'New tab (_blank)', value: '_blank' },
          ],
        },
      },
      defaultItemProps: {
        image: '',
        alt: '',
        overlayColor: '',
        heading: 'Build faster with BS CMS',
        subheading: 'Lightweight, accessible pages rendered with zero bloat.',
        buttonLabel: 'Get started',
        buttonUrl: '#',
        buttonTarget: '_self',
      },
    },
    height: { type: 'text', label: 'Minimum height', placeholder: '460px or 65vh' },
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
      {
        image: '',
        alt: '',
        overlayColor: '',
        heading: 'Welcome to your site',
        subheading: 'Create clean, fast, accessible landing pages in minutes.',
        buttonLabel: 'Learn more',
        buttonUrl: '#',
        buttonTarget: '_self',
      },
      {
        image: '',
        alt: '',
        overlayColor: '',
        heading: 'Designed for speed',
        subheading: 'CSS scroll snap and native HTML keep your bundle tiny.',
        buttonLabel: 'Explore',
        buttonUrl: '#',
        buttonTarget: '_self',
      },
    ],
    height: '460px',
    autoplay: 'no',
    intervalMs: 5000,
    showArrows: 'yes',
    showDots: 'yes',
    customClass: '',
    settings: {},
  },
  render: ({
    id,
    slides = [],
    height = '460px',
    autoplay = 'no',
    intervalMs = 5000,
    showArrows = 'yes',
    showDots = 'yes',
    customClass,
    settings,
  }) => {
    const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);
    const className = ['bs-hero-slider', customClass?.trim(), extraClass].filter(Boolean).join(' ');
    const total = slides.length;

    return (
      <CarouselShell
        id={rootId}
        label="Hero slider"
        slideCount={total}
        slidesPerView={1}
        gap="0px"
        showArrows={showArrows === 'yes'}
        showDots={showDots === 'yes'}
        autoplay={autoplay === 'yes'}
        intervalMs={intervalMs || 5000}
        className={className}
        style={{ ...rootStyle, '--bs-hero-height': height || '460px' } as React.CSSProperties}
      >
        {slides.map((slide, idx) => {
          const safeImg = isSafeMediaUrl(slide.image) ? slide.image.trim() : '';
          const safeUrl = slide.buttonUrl && isSafeLinkUrl(slide.buttonUrl) ? slide.buttonUrl.trim() : '';
          const showBtn = Boolean(slide.buttonLabel?.trim() && safeUrl);

          return (
            <div
              key={idx}
              className="bs-carousel__slide bs-hero-slider__slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} of ${total}`}
              data-bs-slide=""
              style={
                slide.overlayColor?.trim()
                  ? ({ '--bs-hero-overlay': slide.overlayColor.trim() } as React.CSSProperties)
                  : undefined
              }
            >
              {safeImg && (
                <img
                  className="bs-hero-slider__bg"
                  src={safeImg}
                  alt={slide.alt || ''}
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  fetchPriority={idx === 0 ? 'high' : undefined}
                  decoding="async"
                />
              )}
              {slide.overlayColor?.trim() ? (
                <div className="bs-hero-slider__overlay" aria-hidden="true" />
              ) : null}
              <div className="bs-hero-slider__content">
                {slide.heading && <h2 className="bs-hero-slider__heading">{slide.heading}</h2>}
                {slide.subheading && <p className="bs-hero-slider__subheading">{slide.subheading}</p>}
                {showBtn && (
                  <a
                    href={safeUrl}
                    className="bs-button bs-button--primary bs-button--md"
                    target={slide.buttonTarget === '_blank' ? '_blank' : undefined}
                    rel={slide.buttonTarget === '_blank' ? 'noopener noreferrer' : undefined}
                  >
                    {slide.buttonLabel}
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </CarouselShell>
    );
  },
};
