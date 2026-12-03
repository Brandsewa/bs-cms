// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

const { renderPuckToHtml } = await import('../src/render.js');

const embedCode = readFileSync(resolve(__dirname, '../../../core/public/site-assets/embed.js'), 'utf8');
const mod = { exports: {} as Record<string, unknown> };
new Function('module', 'exports', embedCode)(mod, mod.exports);
const BSEmbed = mod.exports as {
  initCarousels: (root?: Document) => void;
  initLightbox: (root?: Document) => void;
  initShareButtons: (root?: Document) => void;
};

describe('embed.js progressive enhancement for new widgets', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    delete (document as unknown as Record<string, unknown>)._bsLightboxInitialized;
    delete (document as unknown as Record<string, unknown>)._bsShareInitialized;
  });

  it('wires carousel prev/next/dot controls and updates status live region', () => {
    document.body.innerHTML = renderPuckToHtml({
      root: { props: {} },
      content: [
        {
          type: 'HeroSlider',
          props: {
            id: 'hero-js',
            slides: [
              { image: 'https://example.com/1.jpg', heading: 'One' },
              { image: 'https://example.com/2.jpg', heading: 'Two' },
              { image: 'https://example.com/3.jpg', heading: 'Three' },
            ],
          },
        },
      ],
    });

    const track = document.querySelector('.bs-carousel__track') as HTMLElement;
    track.scrollTo = vi.fn();

    BSEmbed.initCarousels(document);

    const nextBtn = document.querySelector('[data-direction="next"]') as HTMLButtonElement;
    const dots = document.querySelectorAll('[data-bs-carousel-dot]');
    const status = document.querySelector('[data-bs-carousel-status]') as HTMLElement;

    expect(status.textContent).toBe('Slide 1 of 3');
    nextBtn.click();
    expect(status.textContent).toBe('Slide 2 of 3');
    expect(dots[1]?.getAttribute('aria-current')).toBe('true');

    (dots[2] as HTMLButtonElement).click();
    expect(status.textContent).toBe('Slide 3 of 3');
    expect(dots[2]?.getAttribute('aria-current')).toBe('true');
  });

  it('opens native <dialog> lightbox on ImageGallery trigger click', () => {
    document.body.innerHTML = renderPuckToHtml({
      root: { props: {} },
      content: [
        {
          type: 'ImageGallery',
          props: {
            id: 'gal-js',
            layout: 'grid',
            enableLightbox: 'yes',
            items: [
              { src: 'https://example.com/pic.jpg', alt: 'Sample Pic', caption: 'Caption text' },
            ],
          },
        },
      ],
    });

    BSEmbed.initLightbox(document);

    const trigger = document.querySelector('[data-bs-lightbox-src]') as HTMLButtonElement;
    trigger.click();

    const dialog = document.querySelector('dialog.bs-lightbox') as HTMLDialogElement;
    expect(dialog).toBeTruthy();
    const img = dialog.querySelector('.bs-lightbox__img') as HTMLImageElement;
    const cap = dialog.querySelector('.bs-lightbox__caption') as HTMLElement;
    expect(img.src).toBe('https://example.com/pic.jpg');
    expect(img.alt).toBe('Sample Pic');
    expect(cap.textContent).toBe('Caption text');
  });

  it('invokes navigator.share when available and falls back to clipboard when absent', async () => {
    document.body.innerHTML = renderPuckToHtml({
      root: { props: {} },
      content: [
        {
          type: 'ShareButton',
          props: {
            id: 'share-js',
            label: 'Share',
            shareTitle: 'Hello',
            shareUrl: 'https://example.com/hello',
          },
        },
      ],
    });

    const shareMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: shareMock, configurable: true });

    BSEmbed.initShareButtons(document);
    const btn = document.querySelector('[data-bs-share]') as HTMLButtonElement;
    btn.click();

    expect(shareMock).toHaveBeenCalledWith({
      title: 'Hello',
      url: 'https://example.com/hello',
    });

    // Test clipboard fallback
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    btn.click();
    await Promise.resolve();
    expect(writeTextMock).toHaveBeenCalledWith('https://example.com/hello');
  });
});
