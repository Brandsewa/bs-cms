import { describe, expect, it } from 'vitest';
import { contrastAdvice, contrastRatio, parseColor } from '../src/components/bricks-controls/contrast';

describe('contrast helpers', () => {
  it('parses hex and rgb colours', () => {
    expect(parseColor('#fff')).toEqual([255, 255, 255]);
    expect(parseColor('#1e3d2b')).toEqual([30, 61, 43]);
    expect(parseColor('rgb(10, 20, 30)')).toEqual([10, 20, 30]);
    expect(parseColor('var(--x)')).toBeNull();
  });

  it('computes WCAG ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });

  it('warns for theme-default dark text on a dark background and suggests light text', () => {
    // The showcase hero: dark green background, no text colour chosen.
    const advice = contrastAdvice('#1e3d2b', undefined);
    expect(advice).not.toBeNull();
    expect(advice!.suggestion).toBe('#ffffff');
  });

  it('suggests dark text on a pale background with pale text', () => {
    expect(contrastAdvice('#f7f5ee', '#ffffff')!.suggestion).toBe('#111827');
  });

  it('stays quiet when contrast is fine or unknown', () => {
    expect(contrastAdvice('#1e3d2b', '#ffffff')).toBeNull();
    expect(contrastAdvice('#ffffff', undefined)).toBeNull();
    expect(contrastAdvice('', undefined)).toBeNull();
    expect(contrastAdvice('linear-gradient(red, blue)', undefined)).toBeNull();
  });
});
