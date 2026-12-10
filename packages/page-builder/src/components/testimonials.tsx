import React from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { isSafeMediaUrl } from '../url.js';
import { LucideIcon } from './lucide-icon.js';
import { IconPicker } from './bricks-controls/icon-picker.js';
import { CarouselShell } from './carousel-shell.js';
import type { LayoutSettings } from './layout-common.js';
import { resolveWidgetRoot, widgetStyleField } from './widget-style.js';

export interface TestimonialItem {
  rating: number;
  title: string;
  description: string;
  reviewerName: string;
  reviewerRole?: string;
  reviewerAvatarSrc?: string;
  reviewerIcon?: string;
}

export interface TestimonialsProps {
  items: TestimonialItem[];
  layout: 'slider' | 'grid';
  slidesPerView: number;
  showArrows: 'yes' | 'no';
  showDots: 'yes' | 'no';
  customClass?: string;
  settings?: LayoutSettings;
}

function renderStars(rating: number) {
  const clamped = Math.max(1, Math.min(5, Math.round(rating || 5)));
  return (
    <div
      className="bs-testimonial-card__stars"
      role="img"
      aria-label={`${clamped} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, idx) => (
        <svg
          key={idx}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={idx < clamped ? 'bs-testimonial-card__star' : 'bs-testimonial-card__star bs-testimonial-card__star--empty'}
        >
          <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ))}
    </div>
  );
}

/**
 * Testimonials widget in card format with CSS Scroll Snap slider or grid mode.
 * Displays review stars, title, description, reviewer name, and avatar/icon.
 */
export const Testimonials: ComponentConfig<TestimonialsProps> = {
  label: 'Testimonials',
  fields: {
    items: {
      type: 'array',
      label: 'Testimonials',
      getItemSummary: (item) => item.reviewerName || item.title || 'Testimonial',
      arrayFields: {
        rating: { type: 'number', label: 'Rating (1-5)', min: 1, max: 5 },
        title: { type: 'text', label: 'Review title' },
        description: { type: 'textarea', label: 'Review description' },
        reviewerName: { type: 'text', label: 'Reviewer name' },
        reviewerRole: { type: 'text', label: 'Reviewer role / company (optional)' },
        reviewerAvatarSrc: { type: 'text', label: 'Reviewer image URL (optional)', placeholder: 'https://…' },
        reviewerIcon: {
          type: 'custom',
          label: 'Reviewer fallback icon',
          render: ({ value, onChange, readOnly }) => (
            <IconPicker
              value={typeof value === 'string' ? value : 'user'}
              onChange={onChange}
              readOnly={readOnly}
            />
          ),
        },
      },
      defaultItemProps: {
        rating: 5,
        title: 'Clean and reliable',
        description: 'Switching to BS CMS cut our page load time in half.',
        reviewerName: 'Alex Rivera',
        reviewerRole: 'Product Lead',
        reviewerAvatarSrc: '',
        reviewerIcon: 'user',
      },
    },
    layout: {
      type: 'radio',
      label: 'Layout',
      options: [
        { label: 'Slider', value: 'slider' },
        { label: 'Grid', value: 'grid' },
      ],
    },
    slidesPerView: {
      type: 'select',
      label: 'Cards per view (desktop)',
      options: [
        { label: '1', value: 1 },
        { label: '2', value: 2 },
        { label: '3', value: 3 },
      ],
    },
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
    items: [
      {
        rating: 5,
        title: 'Incredibly fast pages',
        description: 'Our landing pages now score 99+ on Lighthouse with zero extra scripts.',
        reviewerName: 'Priya Sharma',
        reviewerRole: 'Marketing Director',
        reviewerAvatarSrc: '',
        reviewerIcon: 'user',
      },
      {
        rating: 5,
        title: 'Effortless editing',
        description: 'The page builder is intuitive and matches our live site pixel-for-pixel.',
        reviewerName: 'Daniel Kim',
        reviewerRole: 'Founder',
        reviewerAvatarSrc: '',
        reviewerIcon: 'user',
      },
      {
        rating: 4,
        title: 'Great accessibility',
        description: 'Keyboard navigation and dark mode work cleanly right out of the box.',
        reviewerName: 'Elena Novak',
        reviewerRole: 'UX Engineer',
        reviewerAvatarSrc: '',
        reviewerIcon: 'user',
      },
    ],
    layout: 'slider',
    slidesPerView: 2,
    showArrows: 'yes',
    showDots: 'yes',
    customClass: '',
    settings: {},
  },
  render: ({
    id,
    items = [],
    layout = 'slider',
    slidesPerView = 2,
    showArrows = 'yes',
    showDots = 'yes',
    customClass,
    settings,
  }) => {
    const perView = Math.max(1, Math.min(3, Number(slidesPerView) || 2));
    const { rootId, extraClass, rootStyle } = resolveWidgetRoot(id, settings);
    const className = ['bs-testimonials', customClass?.trim(), extraClass].filter(Boolean).join(' ');

    const renderCard = (item: TestimonialItem, idx: number, isSlider: boolean) => {
      const safeAvatar =
        item.reviewerAvatarSrc && isSafeMediaUrl(item.reviewerAvatarSrc)
          ? item.reviewerAvatarSrc.trim()
          : '';

      return (
        <article
          key={idx}
          className={isSlider ? 'bs-carousel__slide bs-testimonial-card' : 'bs-testimonial-card'}
          role={isSlider ? 'group' : undefined}
          aria-roledescription={isSlider ? 'slide' : undefined}
          aria-label={isSlider ? `${idx + 1} of ${items.length}` : undefined}
          data-bs-slide={isSlider ? '' : undefined}
        >
          {renderStars(item.rating)}
          {item.title && <h3 className="bs-testimonial-card__title">{item.title}</h3>}
          {item.description && <blockquote className="bs-testimonial-card__quote">{item.description}</blockquote>}
          <footer className="bs-testimonial-card__author">
            {safeAvatar ? (
              <img
                className="bs-testimonial-card__avatar"
                src={safeAvatar}
                alt={item.reviewerName || 'Reviewer'}
                loading="lazy"
                decoding="async"
              />
            ) : (
              <span className="bs-testimonial-card__avatar-icon" aria-hidden="true">
                <LucideIcon name={item.reviewerIcon || 'user'} size={20} />
              </span>
            )}
            <div>
              {item.reviewerName && <span className="bs-testimonial-card__name">{item.reviewerName}</span>}
              {item.reviewerRole && <span className="bs-testimonial-card__role">{item.reviewerRole}</span>}
            </div>
          </footer>
        </article>
      );
    };

    if (layout === 'grid') {
      return (
        <div
          id={rootId}
          className={className}
          style={{ ...rootStyle, '--bs-slides-per-view': String(perView) } as React.CSSProperties}
        >
          <div className="bs-testimonials__grid">
            {items.map((item, idx) => renderCard(item, idx, false))}
          </div>
        </div>
      );
    }

    return (
      <CarouselShell
        id={rootId}
        label="Testimonials"
        slideCount={items.length}
        slidesPerView={perView}
        gap="1.25rem"
        showArrows={showArrows === 'yes'}
        showDots={showDots === 'yes'}
        className={className}
        style={rootStyle}
      >
        {items.map((item, idx) => renderCard(item, idx, true))}
      </CarouselShell>
    );
  },
};
