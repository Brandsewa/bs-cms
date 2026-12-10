import { describe, expect, it } from 'vitest';
import {
  THEME_PRESETS,
  computeContrastRatio,
  extractPageTheme,
  generateResponsiveCss,
  generateThemeCss,
  wcagRating,
  type PuckData,
} from '../src/index.js';

describe('Page Theme engine', () => {
  it('extracts theme from root.props.theme and root.theme', () => {
    const fromProps = {
      root: { props: { theme: { colors: { primary: '#123456' } } } },
      content: [],
    } as unknown as PuckData;
    expect(extractPageTheme(fromProps)?.colors?.primary).toBe('#123456');

    const fromRoot = {
      root: { theme: { colors: { primary: '#654321' } } },
      content: [],
    } as unknown as PuckData;
    expect(extractPageTheme(fromRoot)?.colors?.primary).toBe('#654321');
  });

  it('generates media-query CSS with colors, fonts, shapes, and breakpoint headings', () => {
    const preset = THEME_PRESETS[0]!.theme;
    const css = generateThemeCss(preset, 'media');
    expect(css).toContain('--color-primary: #1e3d2b');
    expect(css).toContain('--btn-hover-bg: #152b1e');
    expect(css).toContain('--font-serif:');
    expect(css).toContain('@media (max-width: 1024px)');
    expect(css).toContain('@media (max-width: 767px)');
    expect(css).toContain('font-size: 38px');
    expect(css).toContain('font-size: 30px');
  });

  it('generates editor viewport rules in editor mode', () => {
    const preset = THEME_PRESETS[0]!.theme;
    const css = generateThemeCss(preset, 'editor');
    expect(css).toContain('.bs-puck-editor[data-viewport="tablet"] .bs-site-scope');
    expect(css).toContain('.bs-puck-editor[data-viewport="mobile"] .bs-site-scope');
  });

  it('rejects unsafe CSS values', () => {
    const css = generateThemeCss(
      {
        colors: {
          primary: 'red; } body { display:none',
          background: '#ffffff',
        },
      },
      'media',
    );
    expect(css).not.toContain('display:none');
    expect(css).toContain('--color-bg: #ffffff');
  });

  it('integrates theme CSS into generateResponsiveCss', () => {
    const data = {
      root: { props: { theme: THEME_PRESETS[1]!.theme } },
      content: [],
    } as unknown as PuckData;
    const css = generateResponsiveCss(data, 'media');
    expect(css).toContain('--color-primary: #2563eb');
  });

  it('computes WCAG contrast ratios accurately', () => {
    const blackOnWhite = computeContrastRatio('#000000', '#ffffff');
    expect(blackOnWhite).toBeCloseTo(21, 1);
    expect(wcagRating(blackOnWhite).pass).toBe(true);
    expect(wcagRating(blackOnWhite).label).toContain('AAA');

    const low = computeContrastRatio('#999999', '#aaaaaa');
    expect(wcagRating(low).pass).toBe(false);
    expect(wcagRating(low).label).toContain('Fail');
  });
});
