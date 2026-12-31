import { describe, it, expect } from 'vitest';
import { renderPuckToHtml } from '../src/render.js';
import type { PuckData } from '../src/types.js';

function page(content: PuckData['content']): PuckData {
  return { root: { props: {} }, content };
}

describe('New lightweight widgets SSR rendering', () => {
  it('renders Logo with dark-mode <picture> source and dimensions', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'Logo',
          props: {
            id: 'logo-1',
            lightSrc: 'https://example.com/logo-light.svg',
            darkSrc: 'https://example.com/logo-dark.svg',
            alt: 'Acme',
            link: '/home',
            width: '180px',
            height: '44px',
            align: 'center',
          },
        },
      ]),
    );
    expect(html).toContain('bs-logo--center');
    expect(html).toContain('<picture class="bs-logo__picture">');
    expect(html).toContain('media="(prefers-color-scheme: dark)"');
    expect(html).toContain('https://example.com/logo-dark.svg');
    expect(html).toContain('https://example.com/logo-light.svg');
    expect(html).toContain('width="180"');
    expect(html).toContain('height="44"');
    expect(html).toContain('href="/home"');
  });

  it('drops unsafe URLs in Logo', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'Logo',
          props: {
            id: 'logo-bad',
            lightSrc: 'javascript:alert(1)',
            alt: 'Bad',
          },
        },
      ]),
    );
    expect(html).not.toContain('<img');
    expect(html).not.toContain('javascript:');
  });

  it('renders IconBoxes with icon, title, description, and safe CTA button', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'IconBoxes',
          props: {
            id: 'ib-1',
            columns: 2,
            iconPosition: 'left',
            items: [
              {
                icon: 'zap',
                title: 'Fast',
                description: 'Instant loads',
                buttonLabel: 'Read more',
                buttonUrl: '/fast',
              },
              {
                icon: 'shield',
                title: 'Unsafe link',
                description: 'Should strip unsafe url',
                buttonLabel: 'Click',
                buttonUrl: 'javascript:alert(1)',
              },
            ],
          },
        },
      ]),
    );
    expect(html).toContain('bs-icon-boxes--left');
    expect(html).toContain('--bs-icon-boxes-cols:2');
    expect(html).toContain('Fast');
    expect(html).toContain('href="/fast"');
    expect(html).not.toContain('javascript:alert(1)');
  });

  it('renders IconList with inline and collapsible info boxes', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'IconList',
          props: {
            id: 'il-1',
            layout: 'grid',
            divided: 'yes',
            items: [
              {
                icon: 'check',
                title: 'Item A',
                text: 'Main text',
                infoBoxText: 'Inline info',
                infoBoxMode: 'inline',
              },
              {
                icon: 'info',
                title: 'Item B',
                text: 'Secondary',
                infoBoxText: 'Hidden details',
                infoBoxMode: 'collapsible',
                infoBoxLabel: 'Details',
              },
            ],
          },
        },
      ]),
    );
    expect(html).toContain('bs-icon-list--grid');
    expect(html).toContain('bs-icon-list--divided');
    expect(html).toContain('<aside class="bs-icon-list__info">Inline info</aside>');
    expect(html).toContain('<details class="bs-icon-list__info-toggle"><summary>Details</summary>');
  });

  it('renders HeroSlider with LCP fetchpriority on slide 0 and carousel attributes', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'HeroSlider',
          props: {
            id: 'hero-1',
            height: '500px',
            autoplay: 'yes',
            intervalMs: 4000,
            showArrows: 'yes',
            showDots: 'yes',
            slides: [
              {
                image: 'https://example.com/hero1.jpg',
                alt: 'Slide 1',
                heading: 'Hero One',
                subheading: 'Sub One',
                buttonLabel: 'Start',
                buttonUrl: '/start',
              },
              {
                image: 'https://example.com/hero2.jpg',
                alt: 'Slide 2',
                heading: 'Hero Two',
              },
            ],
          },
        },
      ]),
    );
    expect(html).toContain('data-bs-carousel=""');
    expect(html).toContain('aria-roledescription="carousel"');
    expect(html).toMatch(/fetchpriority="high"/i);
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('Hero One');
    expect(html).toContain('href="/start"');
  });

  it('renders ImageGallery in grid and carousel modes with lightbox triggers', () => {
    const gridHtml = renderPuckToHtml(
      page([
        {
          type: 'ImageGallery',
          props: {
            id: 'gal-1',
            layout: 'grid',
            columns: 3,
            enableLightbox: 'yes',
            items: [
              { src: 'https://example.com/1.jpg', alt: 'Photo 1', caption: 'Cap 1' },
              { src: 'https://example.com/2.jpg', alt: 'Photo 2' },
            ],
          },
        },
      ]),
    );
    expect(gridHtml).toContain('bs-gallery--grid');
    expect(gridHtml).toContain('data-bs-lightbox-src="https://example.com/1.jpg"');
    expect(gridHtml).toContain('Cap 1');

    const carouselHtml = renderPuckToHtml(
      page([
        {
          type: 'ImageGallery',
          props: {
            id: 'gal-2',
            layout: 'carousel',
            columns: 2,
            enableLightbox: 'no',
            items: [
              { src: 'https://example.com/1.jpg', alt: 'Photo 1' },
              { src: 'https://example.com/2.jpg', alt: 'Photo 2' },
            ],
          },
        },
      ]),
    );
    expect(carouselHtml).toContain('bs-gallery--carousel');
    expect(carouselHtml).toContain('data-bs-carousel=""');
  });

  it('renders Testimonials with stars, title, description, name, and avatar/icon', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'Testimonials',
          props: {
            id: 'test-1',
            layout: 'slider',
            slidesPerView: 2,
            items: [
              {
                rating: 5,
                title: 'Loved it',
                description: 'Super lightweight.',
                reviewerName: 'Sam',
                reviewerRole: 'CTO',
                reviewerAvatarSrc: 'https://example.com/sam.jpg',
              },
              {
                rating: 4,
                title: 'Solid',
                description: 'Works great.',
                reviewerName: 'Jo',
                reviewerIcon: 'user',
              },
            ],
          },
        },
      ]),
    );
    expect(html).toContain('5 out of 5 stars');
    expect(html).toContain('Loved it');
    expect(html).toContain('https://example.com/sam.jpg');
    expect(html).toContain('bs-testimonial-card__avatar-icon');
    expect(html).toContain('data-bs-carousel=""');
  });

  it('renders ShareButton with Web Share data attributes and polite status region', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'ShareButton',
          props: {
            id: 'share-1',
            label: 'Share page',
            icon: 'share-2',
            shareTitle: 'My Page',
            shareText: 'Check this out',
            shareUrl: 'https://example.com/post',
            variant: 'solid',
          },
        },
      ]),
    );
    expect(html).toContain('bs-share-btn--solid');
    expect(html).toContain('data-bs-share=""');
    expect(html).toContain('data-share-title="My Page"');
    expect(html).toContain('data-share-url="https://example.com/post"');
    expect(html).toContain('aria-live="polite"');
  });

  it('applies Style & Responsive settings (customId, customClass, spacing, background, mobile overrides)', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'IconBoxes',
          props: {
            id: 'ib-styled',
            columns: 2,
            items: [{ icon: 'zap', title: 'Fast', description: 'Speed' }],
            settings: {
              customId: 'features-box',
              customClass: 'my-custom-box',
              backgroundColor: '#f7f5ee',
              padding: { top: '24', right: '24', bottom: '24', left: '24', unit: 'px' },
              responsive: {
                mobile: {
                  backgroundColor: '#1e3d2b',
                },
              },
            },
          },
        },
      ]),
    );
    expect(html).toContain('id="features-box"');
    expect(html).toContain('my-custom-box');
    expect(html).toContain('background-color:#f7f5ee');
    expect(html).toContain('padding-top:24px');
    expect(html).toContain('@media (max-width: 767px)');
    expect(html).toContain('[id="features-box"]');
    expect(html).toContain('background-color: #1e3d2b !important');
  });

  it('renders Slider with fixed height, 5 slidesPerView, transparent bg, and textPosition variants', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'Slider',
          props: {
            id: 'logo-slider',
            slidesPerView: 5,
            aspectRatio: 'auto',
            height: '64px',
            objectFit: 'contain',
            backgroundColor: 'transparent',
            textPosition: 'hidden',
            textAlign: 'center',
            gap: '24px',
            showArrows: 'no',
            showDots: 'no',
            slides: [
              { image: 'https://example.com/spotify.svg', alt: 'Spotify', title: 'Spotify' },
              { image: 'https://example.com/microsoft.svg', alt: 'Microsoft', title: 'Microsoft' },
              { image: 'https://example.com/google.svg', alt: 'Google', title: 'Google' },
              { image: 'https://example.com/webflow.svg', alt: 'Webflow', title: 'Webflow' },
              { image: 'https://example.com/dribbble.svg', alt: 'Dribbble', title: 'Dribbble' },
            ],
          },
        },
        {
          type: 'Slider',
          props: {
            id: 'overlay-slider',
            slidesPerView: 1,
            height: '280px',
            textPosition: 'overlay-center',
            textAlign: 'center',
            slides: [
              {
                image: 'https://example.com/banner.jpg',
                alt: 'Banner',
                title: 'Overlay Title',
                caption: 'Centered caption',
              },
            ],
          },
        },
      ]),
    );
    expect(html).toContain('bs-slider--fixed-height');
    expect(html).toContain('bs-slider--text-hidden');
    expect(html).toContain('--bs-slides-per-view:5');
    expect(html).toContain('--bs-slider-height:64px');
    expect(html).toContain('--bs-slider-bg:transparent');
    expect(html).toContain('--bs-slider-text-align:center');
    expect(html).not.toContain('<figcaption class="bs-slider__meta">Spotify</figcaption>');

    expect(html).toContain('bs-slider--text-overlay-center');
    expect(html).toContain('bs-slider__meta--overlay');
    expect(html).toContain('Overlay Title');
    expect(html).toContain('Centered caption');
  });

  it('defaults Slider to 120px height, contain scaling, auto aspect ratio, and hidden text', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'Slider',
          props: {
            id: 'default-slider',
            slides: [
              { image: 'https://example.com/logo1.png', alt: 'Logo 1', title: 'Logo 1' },
            ],
          },
        },
      ]),
    );
    expect(html).toContain('bs-slider--fixed-height');
    expect(html).toContain('bs-slider--fit-contain');
    expect(html).toContain('bs-slider--text-hidden');
    expect(html).toContain('--bs-slider-height:120px');
    expect(html).toContain('--bs-slider-ratio:auto');
    expect(html).toContain('--bs-slider-fit:contain');
    expect(html).not.toContain('bs-slider__meta');
  });

  it('renders Accordion with rich-text formatting, sanitized HTML, and style variation', () => {
    const html = renderPuckToHtml(
      page([
        {
          type: 'Accordion',
          props: {
            id: 'acc-1',
            variant: 'separated',
            firstOpen: 'yes',
            allowMultiple: 'no',
            items: [
              {
                title: 'Formatted FAQ',
                content: '<h3>Overview</h3><p><strong>Bold</strong> and <em>italic</em></p><ul><li>One</li><li>Two</li></ul><script>alert(1)</script>',
              },
            ],
          },
        },
      ]),
    );
    expect(html).toContain('bs-accordion--separated');
    expect(html).toContain('<h3>Overview</h3>');
    expect(html).toContain('<strong>Bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('<ul><li>One</li><li>Two</li></ul>');
    expect(html).not.toContain('<script>');
  });
});
