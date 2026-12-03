import React, { useRef, useState } from 'react';
import { LucideIcon } from './lucide-icon.js';

export interface CarouselShellProps {
  id: string;
  label: string;
  slideCount: number;
  slidesPerView?: number;
  gap?: string;
  showArrows?: boolean;
  showDots?: boolean;
  autoplay?: boolean;
  intervalMs?: number;
  loop?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Shared accessible CSS Scroll Snap carousel shell. Emits `[data-bs-carousel]`
 * attributes so `embed.js` hydrates the exact same markup on live PHP pages.
 */
export function CarouselShell({
  id,
  label,
  slideCount,
  slidesPerView = 1,
  gap = '1rem',
  showArrows = true,
  showDots = true,
  autoplay = false,
  intervalMs = 5000,
  loop,
  className,
  style,
  children,
}: CarouselShellProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const shouldLoop = loop ?? slideCount >= 3;

  const goTo = (idx: number) => {
    if (slideCount <= 0) return;
    const nextIdx = shouldLoop
      ? ((idx % slideCount) + slideCount) % slideCount
      : Math.max(0, Math.min(slideCount - 1, idx));
    setActiveIndex(nextIdx);
    const track = trackRef.current;
    const slide = track?.querySelectorAll<HTMLElement>('[data-bs-slide]')[nextIdx];
    if (track && slide && typeof track.scrollTo === 'function') {
      track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior: 'smooth' });
    }
  };

  const rootClass = ['bs-carousel', className].filter(Boolean).join(' ');
  const cssVars = {
    '--bs-slides-per-view': String(slidesPerView),
    '--bs-carousel-gap': gap,
    ...style,
  } as React.CSSProperties;

  return (
    <section
      id={id}
      className={rootClass}
      style={cssVars}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      data-bs-carousel=""
      data-loop={shouldLoop ? 'true' : 'false'}
      data-autoplay={autoplay ? 'true' : 'false'}
      data-interval={String(intervalMs)}
    >
      <div className="bs-carousel__viewport">
        {showArrows && slideCount > 1 && (
          <div className="bs-carousel__controls">
            <button
              type="button"
              className="bs-carousel__btn"
              data-direction="previous"
              aria-label="Previous slide"
              disabled={!shouldLoop && activeIndex <= 0}
              onClick={() => goTo(activeIndex - 1)}
            >
              <LucideIcon name="chevron-left" size={20} />
            </button>
            <button
              type="button"
              className="bs-carousel__btn"
              data-direction="next"
              aria-label="Next slide"
              disabled={!shouldLoop && activeIndex >= slideCount - 1}
              onClick={() => goTo(activeIndex + 1)}
            >
              <LucideIcon name="chevron-right" size={20} />
            </button>
          </div>
        )}

        <div
          ref={trackRef}
          className="bs-carousel__track"
          tabIndex={0}
          role="group"
          aria-label="Slides"
        >
          {children}
        </div>
      </div>

      <p className="bs-visually-hidden" role="status" aria-live="polite" data-bs-carousel-status="">
        {slideCount > 0 ? `Slide ${activeIndex + 1} of ${slideCount}` : ''}
      </p>

      {showDots && slideCount > 1 && (
        <nav className="bs-carousel__dots" aria-label="Choose a slide">
          {Array.from({ length: slideCount }, (_, idx) => {
            const isCurrent = idx === activeIndex;
            return (
              <button
                key={idx}
                type="button"
                className={`bs-carousel__dot${isCurrent ? ' is-active' : ''}`}
                data-bs-carousel-dot=""
                aria-label={`Go to slide ${idx + 1}`}
                aria-current={isCurrent ? 'true' : 'false'}
                onClick={() => goTo(idx)}
              />
            );
          })}
        </nav>
      )}
    </section>
  );
}
