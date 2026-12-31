import { describe, expect, it } from 'vitest';
import {
  computeLayoutStyles,
  defaultBlockSettings,
  defaultContainerSettings,
  defaultSectionSettings,
  layoutClassNames,
} from '../src/components/layout-common';
import { computeTextStyles } from '../src/components/text';

// Mirrored in core/tests/Unit/Site/PuckRendererWidgetsTest.php (PHP renderer); keep both in sync.
describe('layout classes and styles', () => {
  it('row layouts stack on mobile and share equal column width by default, and can opt out', () => {
    expect(layoutClassNames({ flexDirection: 'row' }, 'block')).toBe('bs-block bs-layout--row bs-layout--stack-mobile');
    expect(layoutClassNames({ flexDirection: 'row-reverse' }, 'container')).toContain('bs-layout--stack-mobile');
    expect(layoutClassNames({ flexDirection: 'row', flexWrap: 'wrap' }, 'block')).toBe('bs-block bs-layout--stack-mobile');
    expect(layoutClassNames({ flexDirection: 'row', stackOnMobile: false }, 'block')).toBe('bs-block bs-layout--row');
    expect(layoutClassNames({ flexDirection: 'column' }, 'block')).toBe('bs-block');
    expect(layoutClassNames({ flexDirection: 'row', display: 'grid' }, 'block')).toBe('bs-block');
  });

  it('keeps deferred/reveal/custom classes', () => {
    expect(layoutClassNames({ deferRendering: true, revealAnimation: 'fade-up', customClass: 'x' }, 'section')).toBe(
      'bs-section bs-section--deferred bs-reveal-fade-up x'
    );
    expect(layoutClassNames({ deferRendering: true }, 'block')).toBe('bs-block');
  });

  it('a text colour also sets the heading/text/outline variables', () => {
    const style = computeLayoutStyles({ color: '#ffffff' }, 'section') as Record<string, string>;
    expect(style.color).toBe('#ffffff');
    expect(style['--color-heading']).toBe('#ffffff');
    expect(style['--color-text']).toBe('#ffffff');
    expect(style['--bs-outline-color']).toBe('#ffffff');
    expect((computeLayoutStyles({}, 'section') as Record<string, string>)['--color-heading']).toBeUndefined();
  });

  it('defaults container maxWidth to Theme Site Max Width (1200px fallback) and background images to contain', () => {
    const containerStyle = computeLayoutStyles({}, 'container');
    expect(containerStyle.maxWidth).toBe('var(--site-width, 1200px)');

    const bgStyle = computeLayoutStyles({ backgroundImage: '/media/hero.jpg' }, 'section');
    expect(bgStyle.backgroundImage).toBe('url("/media/hero.jpg")');
    expect(bgStyle.backgroundSize).toBe('contain');
    expect(bgStyle.backgroundRepeat).toBe('no-repeat');
    expect(bgStyle.backgroundPosition).toBe('center center');
  });

  it('defaults spacing values to 0 unless explicitly configured', () => {
    expect(defaultSectionSettings.padding).toMatchObject({ top: '0', right: '0', bottom: '0', left: '0' });
    expect(defaultSectionSettings.rowGap).toBe('0');
    expect(defaultSectionSettings.columnGap).toBe('0');
    expect(defaultContainerSettings.padding).toMatchObject({ top: '0', right: '0', bottom: '0', left: '0' });
    expect(defaultContainerSettings.rowGap).toBe('0');
    expect(defaultContainerSettings.maxWidth).toBe('');
    expect(defaultBlockSettings.width).toBe('');
    expect(defaultBlockSettings.rowGap).toBe('0');
  });

  it('normalizes bare numeric fontSize and letterSpacing to px immediately', () => {
    const styles = computeTextStyles({ fontSize: '28', letterSpacing: '1.5', lineHeight: '1.4' });
    expect(styles.fontSize).toBe('28px');
    expect(styles.letterSpacing).toBe('1.5px');
    expect(styles.lineHeight).toBe('1.4');
  });
});
