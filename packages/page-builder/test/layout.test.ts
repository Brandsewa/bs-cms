import { describe, expect, it } from 'vitest';
import { computeLayoutStyles, layoutClassNames } from '../src/components/layout-common';

// Mirrored in core/tests/Unit/Site/PuckRendererWidgetsTest.php (PHP renderer); keep both in sync.
describe('layout classes and styles', () => {
  it('row layouts stack on mobile by default, and can opt out', () => {
    expect(layoutClassNames({ flexDirection: 'row' }, 'block')).toBe('bs-block bs-layout--stack-mobile');
    expect(layoutClassNames({ flexDirection: 'row-reverse' }, 'container')).toContain('bs-layout--stack-mobile');
    expect(layoutClassNames({ flexDirection: 'row', stackOnMobile: false }, 'block')).toBe('bs-block');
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
});
