import { describe, it, expect } from 'vitest';
import { renderPuckToHtml } from '../src/index.js';

/** Shorthand: render a single component row through the full pipeline. */
function renderOne(type: string, props: Record<string, unknown>): string {
  return renderPuckToHtml({ root: {}, content: [{ type, props }] });
}

describe('renderPuckToHtml', () => {
  it('renders Section with custom tag, full width, and computed styles', () => {
    const html = renderOne('Section', {
      id: 'hero-section',
      settings: {
        tag: 'section',
        backgroundColor: '#1e3d2b',
        padding: { top: '80', right: '24', bottom: '80', left: '24', unit: 'px' },
        customClass: 'landing-hero',
      },
    });
    expect(html).toContain('<section');
    expect(html).toContain('id="hero-section"');
    expect(html).toContain('class="bs-section landing-hero"');
    expect(html).toContain('background-color:#1e3d2b');
    expect(html).toContain('padding-top:80px');
    expect(html).toContain('padding-bottom:80px');
    expect(html).toContain('width:100%');
  });

  it('renders Container with constrained max-width and auto margins', () => {
    const html = renderOne('Container', {
      id: 'main-container',
      settings: {
        maxWidth: '1200px',
        gap: '24',
        gapUnit: 'px',
        padding: { top: '0', right: '20', bottom: '0', left: '20', unit: 'px' },
      },
    });
    expect(html).toContain('<div');
    expect(html).toContain('id="main-container"');
    expect(html).toContain('class="bs-container"');
    expect(html).toContain('max-width:1200px');
    expect(html).toContain('margin-left:auto');
    expect(html).toContain('margin-right:auto');
    expect(html).toContain('gap:24px');
  });

  it('renders Block with custom styles and display flex', () => {
    const html = renderOne('Block', {
      id: 'feature-card',
      settings: {
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: '#e2e8f0',
        padding: { top: '24', right: '24', bottom: '24', left: '24', unit: 'px' },
        customClass: 'shadow-card',
      },
    });
    expect(html).toContain('<div');
    expect(html).toContain('id="feature-card"');
    expect(html).toContain('class="bs-block shadow-card"');
    expect(html).toContain('background-color:#ffffff');
    expect(html).toContain('border-radius:8px');
    expect(html).toContain('border-style:solid');
    expect(html).toContain('padding-top:24px');
  });

  it('renders nested Section > Container > Block > Text layout tree', () => {
    const data = {
      root: {},
      content: [
        {
          type: 'Section',
          props: {
            id: 'sec-1',
            settings: { tag: 'section', backgroundColor: '#f8fafc' },
          },
        },
      ],
      zones: {
        'sec-1:default': [
          {
            type: 'Container',
            props: {
              id: 'con-1',
              settings: { maxWidth: '1200px' },
            },
          },
        ],
        'con-1:default': [
          {
            type: 'Block',
            props: {
              id: 'blk-1',
              settings: { customClass: 'hero-block' },
            },
          },
        ],
        'blk-1:default': [
          {
            type: 'Text',
            props: {
              id: 'txt-1',
              settings: {
                text: 'Welcome to BS CMS with Bricks Elements',
                tag: 'h1',
                fontSize: '36px',
                fontWeight: '700',
              },
            },
          },
        ],
      },
    };

    const html = renderPuckToHtml(data);
    expect(html).toContain('class="bs-section"');
    expect(html).toContain('class="bs-container"');
    expect(html).toContain('class="bs-block hero-block"');
    expect(html).toContain('<h1');
    expect(html).toContain('Welcome to BS CMS with Bricks Elements');
    expect(html).toContain('font-size:36px');
    expect(html).toContain('font-weight:700');

    // Check hierarchy: Section contains Container contains Block contains Text
    const secIdx = html.indexOf('bs-section');
    const conIdx = html.indexOf('bs-container');
    const blkIdx = html.indexOf('bs-block');
    const txtIdx = html.indexOf('Welcome to BS CMS with Bricks Elements');

    expect(secIdx).toBeGreaterThanOrEqual(0);
    expect(conIdx).toBeGreaterThan(secIdx);
    expect(blkIdx).toBeGreaterThan(conIdx);
    expect(txtIdx).toBeGreaterThan(blkIdx);
  });

  it('renders Text widget with custom tag and computed styles', () => {
    const html = renderOne('Text', {
      id: 'text-1',
      settings: {
        text: 'Clean typography for everyone.',
        tag: 'h2',
        color: '#1e3d2b',
        fontSize: '24px',
        fontWeight: '700',
        textAlign: 'center',
        margin: { top: '10', right: '0', bottom: '20', left: '0', unit: 'px' },
        padding: { top: '8', right: '16', bottom: '8', left: '16', unit: 'px' },
      },
    });
    expect(html).toContain('<h2 id="text-1" class="bs-text"');
    expect(html).toContain('Clean typography for everyone.');
    expect(html).toContain('color:#1e3d2b');
    expect(html).toContain('font-size:24px');
    expect(html).toContain('font-weight:700');
    expect(html).toContain('text-align:center');
    expect(html).toContain('margin-top:10px');
    expect(html).toContain('margin-bottom:20px');
    expect(html).toContain('padding-top:8px');
    expect(html).toContain('padding-right:16px');
  });

  it('renders Text widget with word limit and read more', () => {
    const html = renderOne('Text', {
      id: 'text-2',
      settings: {
        text: 'One two three four five six seven eight nine ten',
        wordsLimit: 4,
        readMore: '...',
      },
    });
    expect(html).toContain('One two three four ...');
    expect(html).not.toContain('five six');
  });

  it('renders Text widget with link', () => {
    const html = renderOne('Text', {
      id: 'text-3',
      settings: {
        text: 'Click here',
        link: 'https://example.com',
        linkTarget: '_blank',
      },
    });
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('class="bs-text__link"');
  });

  it('renders Icon widget with custom size, color, and badge styles', () => {
    const html = renderOne('Icon', {
      id: 'icon-star',
      settings: {
        icon: 'star',
        size: 40,
        color: '#ffb800',
        strokeWidth: 2.5,
        align: 'center',
        backgroundColor: '#fef3c7',
        borderRadius: '9999px',
        padding: { top: '12', right: '12', bottom: '12', left: '12', unit: 'px' },
        customClass: 'feature-star-icon',
      },
    });
    expect(html).toContain('id="icon-star"');
    expect(html).toContain('class="bs-icon-wrapper feature-star-icon"');
    expect(html).toContain('justify-content:center');
    expect(html).toContain('class="bs-icon-badge"');
    expect(html).toContain('background-color:#fef3c7');
    expect(html).toContain('border-radius:9999px');
    expect(html).toContain('padding-top:12px');
    expect(html).toContain('width="40"');
    expect(html).toContain('height="40"');
    expect(html).toContain('stroke="#ffb800"');
    expect(html).toContain('stroke-width="2.5"');
  });

  it('renders Icon widget wrapped in a link', () => {
    const html = renderOne('Icon', {
      id: 'icon-link',
      settings: {
        icon: 'heart',
        link: 'https://example.com/favorites',
        linkTarget: '_blank',
      },
    });
    expect(html).toContain('<a href="https://example.com/favorites"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('class="bs-icon__link"');
  });

  it('renders ImageBlock with figure, img, caption and blocks unsafe src schemes', () => {
    const html = renderOne('ImageBlock', {
      id: 'img-1',
      settings: undefined,
      src: '/media/hero.webp',
      alt: 'Botanical garden',
      caption: 'Spring bloom',
    });
    expect(html).toContain('<figure id="img-1" class="bs-image">');
    expect(html).toContain('src="/media/hero.webp"');
    expect(html).toContain('alt="Botanical garden"');
    expect(html).toContain('<figcaption class="bs-image__caption">Spring bloom</figcaption>');

    const unsafeHtml = renderOne('ImageBlock', {
      id: 'img-xss',
      src: 'javascript:alert(1)',
      alt: 'XSS',
    });
    expect(unsafeHtml).not.toContain('javascript:');
    expect(unsafeHtml).not.toContain('<img');
  });

  it('renders ContactForm with data-bs-form placeholder for embed.js', () => {
    const html = renderOne('ContactForm', {
      id: 'cf-1',
      formHandle: 'quote-request',
      heading: 'Request a quote',
      subheading: 'Reply within 24h',
    });
    expect(html).toContain('<section id="cf-1" class="bs-contact-form">');
    expect(html).toContain('data-bs-form="quote-request"');
    expect(html).toContain('Request a quote');
    expect(html).toContain('Reply within 24h');
  });

  it('renders CollectionLoop with data attributes for faceted filtering', () => {
    const html = renderOne('CollectionLoop', {
      id: 'loop-hotels',
      collection: 'hotels',
      heading: 'Featured Hotels',
      limit: 6,
      columns: '2',
      sort: '-published_at',
      filterFields: 'city,tier',
      displayFields: 'city,price_per_night',
      enableSearch: true,
      emptyText: 'No hotels match.',
    });
    expect(html).toContain('<section id="loop-hotels" class="bs-collection-loop bs-collection-loop--cols-2"');
    expect(html).toContain('data-bs-collection="hotels"');
    expect(html).toContain('data-bs-limit="6"');
    expect(html).toContain('data-bs-filters="city,tier"');
    expect(html).toContain('data-bs-fields="city,price_per_night"');
    expect(html).toContain('data-bs-search="1"');
    expect(html).toContain('Featured Hotels');
  });

  it('renders Button with style, size, align, and safe link', () => {
    const html = renderOne('Button', {
      id: 'btn-1',
      text: 'Get Started',
      link: 'https://example.com',
      linkTarget: '_blank',
      style: 'outline',
      size: 'lg',
      align: 'center',
    });
    expect(html).toContain('bs-button-wrap--center');
    expect(html).toContain('bs-button--outline bs-button--lg');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('Get Started');
  });

  it('renders Video for YouTube URLs with privacy-enhanced embed', () => {
    const html = renderOne('Video', {
      id: 'vid-1',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      aspectRatio: '16/9',
    });
    expect(html).toContain('class="bs-video"');
    expect(html).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  });

  it('renders Divider and Spacer with configured dimensions', () => {
    const divHtml = renderOne('Divider', {
      id: 'div-1',
      style: 'dashed',
      color: '#cbd5e1',
      thickness: '2px',
      width: '80%',
      align: 'center',
      spacing: '16px',
    });
    expect(divHtml).toContain('bs-divider--center');
    expect(divHtml).toContain('border-top-style:dashed');
    expect(divHtml).toContain('border-top-width:2px');

    const spHtml = renderOne('Spacer', { id: 'sp-1', height: '64px' });
    expect(spHtml).toContain('class="bs-spacer"');
    expect(spHtml).toContain('height:64px');
  });

  it('renders Accordion with native details/summary and Tabs with ARIA roles', () => {
    const accHtml = renderOne('Accordion', {
      id: 'acc-1',
      items: [
        { title: 'Q1', content: 'A1' },
        { title: 'Q2', content: 'A2' },
      ],
      firstOpen: 'yes',
      allowMultiple: 'no',
    });
    expect(accHtml).toContain('class="bs-accordion bs-accordion--bordered"');
    expect(accHtml).toContain('<details class="bs-accordion__item" name="acc-1" open="">');
    expect(accHtml).toContain('Q1');
    expect(accHtml).toContain('A1');

    const tabsHtml = renderOne('Tabs', {
      id: 'tabs-1',
      items: [
        { title: 'First', content: 'Panel 1' },
        { title: 'Second', content: 'Panel 2' },
      ],
      orientation: 'horizontal',
      defaultTab: 0,
    });
    expect(tabsHtml).toContain('role="tablist"');
    expect(tabsHtml).toContain('role="tab"');
    expect(tabsHtml).toContain('role="tabpanel"');
    expect(tabsHtml).toContain('First');
    expect(tabsHtml).toContain('Panel 1');
  });

  it('renders NavMenu with orientation, alignment, and menu handle', () => {
    const html = renderOne('NavMenu', {
      id: 'nav-1',
      menuHandle: 'main',
      orientation: 'horizontal',
      align: 'right',
      gap: '20px',
    });
    expect(html).toContain('bs-nav-menu--horizontal bs-nav-menu--right');
    expect(html).toContain('data-bs-menu="main"');
    expect(html).toContain('gap:20px');
  });

  it('drops unknown types', () => {
    const html = renderPuckToHtml({
      root: {},
      content: [
        { type: 'Text', props: { id: 't1', settings: { text: 'Valid' } } },
        { type: 'Bogus', props: { id: 'b1' } },
        { type: 'Hero', props: { id: 'h1' } }, // Legacy type dropped
      ],
    });
    expect(html).toContain('Valid');
    expect(html).not.toContain('Bogus');
    expect(html).not.toContain('bs-hero');
  });

  it('never throws on garbage input', () => {
    expect(() => renderPuckToHtml(null)).not.toThrow();
    expect(() => renderPuckToHtml(undefined)).not.toThrow();
    expect(() => renderPuckToHtml(42)).not.toThrow();
    expect(() => renderPuckToHtml({ content: [{ type: 'Nope', props: {} }] })).not.toThrow();
    expect(typeof renderPuckToHtml('garbage')).toBe('string');
  });

  it('optimizes ImageBlock priority, decoding, and intrinsic dimensions', () => {
    const heroHtml = renderOne('ImageBlock', {
      id: 'hero-img',
      src: 'https://example.com/hero.jpg',
      settings: {
        alt: 'Hero',
        fetchPriority: 'high',
        loading: 'lazy',
        width: '800',
        height: '400',
        srcSet: 'https://example.com/hero-400.webp 400w, https://example.com/hero-800.webp 800w',
        sizes: '(max-width: 768px) 100vw, 800px',
      },
    });
    expect(heroHtml.toLowerCase()).toContain('fetchpriority="high"');
    expect(heroHtml).toContain('loading="eager"');
    expect(heroHtml).toContain('width="800"');
    expect(heroHtml).toContain('height="400"');
    expect(heroHtml).toContain('srcSet="https://example.com/hero-400.webp 400w, https://example.com/hero-800.webp 800w"');
    expect(heroHtml).toContain('sizes="(max-width: 768px) 100vw, 800px"');

    const stdHtml = renderOne('ImageBlock', {
      id: 'std-img',
      src: 'https://example.com/card.jpg',
      settings: { alt: 'Card', loading: 'lazy' },
    });
    expect(stdHtml).toContain('decoding="async"');
    expect(stdHtml).toContain('loading="lazy"');
    expect(stdHtml).not.toContain('fetchpriority=');
  });

  it('sets preload on self-hosted Video and hidden="until-found" on inactive Tabs', () => {
    const videoHtml = renderOne('Video', {
      id: 'vid-1',
      sourceType: 'file',
      url: 'https://example.com/clip.mp4',
      autoplay: 'no',
      controls: 'yes',
      muted: 'no',
      loop: 'no',
    });
    expect(videoHtml).toContain('preload="metadata"');

    const tabsHtml = renderOne('Tabs', {
      id: 'tabs-opt',
      items: [
        { title: 'One', content: 'First panel' },
        { title: 'Two', content: 'Second panel' },
      ],
      orientation: 'horizontal',
      defaultTab: 0,
    });
    expect(tabsHtml).toContain('focusgroup="tablist nomemory"');
    expect(tabsHtml).toContain('aria-selected="false"');
    expect(tabsHtml).toContain('hidden=""');
    expect(tabsHtml).toContain('class="bs-tabs__panel-inner"');
  });

  it('applies bs-section--deferred and bs-reveal-fade-up when configured', () => {
    const html = renderOne('Section', {
      id: 'below-fold',
      settings: { tag: 'section', deferRendering: true, revealAnimation: 'fade-up' },
    });
    expect(html).toContain('class="bs-section bs-section--deferred bs-reveal-fade-up"');
  });
});
