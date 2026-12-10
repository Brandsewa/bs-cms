import { describe, expect, it } from 'vitest';
import {
  applyResponsivePatch,
  clearResponsiveKeys,
  generateResponsiveCss,
  hasResponsiveOverride,
  renderPuckToHtml,
  resolveEffectiveSettings,
} from '../src/index.js';

describe('responsive design settings', () => {
  it('applies, inherits, and clears per-breakpoint overrides', () => {
    const base = {
      fontSize: '32px',
      textAlign: 'left',
      borderRadius: '4px',
    } as Record<string, unknown>;

    const withTablet = applyResponsivePatch(base, 'tablet', { fontSize: '24px', borderRadius: '12px' });
    const withMobile = applyResponsivePatch(withTablet, 'mobile', { textAlign: 'center' });

    expect(hasResponsiveOverride(withMobile, 'tablet')).toBe(true);
    expect(hasResponsiveOverride(withMobile, 'mobile')).toBe(true);

    const tabletEff = resolveEffectiveSettings(withMobile, 'tablet');
    expect(tabletEff.fontSize).toBe('24px');
    expect(tabletEff.textAlign).toBe('left');
    expect(tabletEff.borderRadius).toBe('12px');

    const mobileEff = resolveEffectiveSettings(withMobile, 'mobile');
    expect(mobileEff.fontSize).toBe('32px'); // tablet does not affect mobile
    expect(mobileEff.textAlign).toBe('center'); // overridden on mobile
    expect(mobileEff.borderRadius).toBe('4px'); // tablet does not affect mobile

    const clearedMobile = clearResponsiveKeys(withMobile, 'mobile');
    expect(hasResponsiveOverride(clearedMobile, 'mobile')).toBe(false);
    expect(hasResponsiveOverride(clearedMobile, 'tablet')).toBe(true);
  });

  it('generates media-query CSS and editor-viewport CSS', () => {
    const data = {
      root: {},
      content: [
        {
          type: 'Heading',
          props: {
            id: 'Heading-1',
            settings: {
              text: 'Responsive Title',
              tag: 'h2',
              fontSize: '40px',
              textAlign: 'left',
              responsive: {
                tablet: { fontSize: '28px', borderRadius: '8px' },
                mobile: { fontSize: '20px', textAlign: 'center', borderWidth: '2px', borderStyle: 'solid', borderColor: '#2563eb' },
              },
            },
          },
        },
      ],
    };

    const mediaCss = generateResponsiveCss(data, 'media');
    expect(mediaCss).toContain('@media (min-width: 768px) and (max-width: 1024px)');
    expect(mediaCss).toContain('@media (max-width: 767px)');
    expect(mediaCss).toContain('[id="Heading-1"]');
    expect(mediaCss).toContain('font-size: 28px !important');
    expect(mediaCss).toContain('border-radius: 8px !important');
    expect(mediaCss).toContain('text-align: center !important');
    expect(mediaCss).toContain('border-width: 2px !important');

    const editorCss = generateResponsiveCss(data, 'editor');
    expect(editorCss).toContain('.bs-puck-editor[data-viewport="tablet"] [id="Heading-1"]');
    expect(editorCss).not.toContain('.bs-puck-editor[data-viewport="tablet"] [id="Heading-1"], .bs-puck-editor[data-viewport="mobile"]');
    expect(editorCss).toContain('.bs-puck-editor[data-viewport="mobile"] [id="Heading-1"]');

    const html = renderPuckToHtml(data);
    expect(html).toContain('<style data-bs-responsive="true">');
    expect(html).toContain('@media (max-width: 767px)');
  });

  it('rejects unsafe CSS values', () => {
    const data = {
      root: {},
      content: [
        {
          type: 'Text',
          props: {
            id: 'Text-1',
            settings: {
              text: 'Hello',
              responsive: {
                mobile: {
                  color: 'red; } body { display: none',
                  textAlign: 'center',
                },
              },
            },
          },
        },
      ],
    };

    const css = generateResponsiveCss(data, 'media');
    expect(css).not.toContain('display: none');
    expect(css).toContain('text-align: center !important');
  });
});
