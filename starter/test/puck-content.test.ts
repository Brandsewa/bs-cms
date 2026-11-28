import { describe, it, expect } from 'vitest';
import { renderPuckToHtml, sanitizePuckData, componentTypes } from '@bs/page-builder';
import { getFixturePages, getPuckDemoContent } from '../src/lib/bs';

const fixturePages = getFixturePages();
const homeFixture = fixturePages.find((p) => p.slug === 'home');
const demoFixture = fixturePages.find((p) => p.slug === 'puck-demo');

describe('fixture pages carry Puck page-builder content', () => {
  it('provides a home page and a puck-demo page with PuckData content', () => {
    expect(homeFixture).toBeDefined();
    expect(demoFixture).toBeDefined();
    for (const page of fixturePages) {
      const data = (page as { content?: unknown }).content as Record<string, unknown>;
      expect(data).toBeInstanceOf(Object);
      expect(Array.isArray(data.content)).toBe(true);
      for (const row of data.content as Array<{ type: string }>) {
        expect(componentTypes).toContain(row.type);
      }
    }
  });

  it('demo page includes Section layout element', () => {
    const types = getPuckDemoContent().content.map((row) => row.type);
    expect(types).toContain('Section');
  });
});

describe('sanitizePuckData', () => {
  it('normalizes missing content to empty Puck data', () => {
    expect(sanitizePuckData(undefined)).toEqual({ root: {}, content: [] });
    expect(sanitizePuckData(null)).toEqual({ root: {}, content: [] });
    expect(sanitizePuckData('garbage')).toEqual({ root: {}, content: [] });
  });

  it('drops unknown component rows and keeps known ones', () => {
    const raw = {
      root: {},
      content: [
        { type: 'Section', props: { id: 's1' } },
        { type: 'LegacyBlock', props: { id: 'x' } },
        { type: 'Text', props: { id: 't1' } },
      ],
    };
    const clean = sanitizePuckData(raw);
    expect(clean.content.map((row) => row.type)).toEqual(['Section', 'Text']);
  });
});

describe('renderPuckToHtml on fixture content', () => {
  const html = renderPuckToHtml(getPuckDemoContent());

  it('renders the Section element markup', () => {
    expect(html).toContain('class="bs-section"');
    expect(html).toContain('Pages, Composed Visually');
  });

  it('renders Container and Block markup', () => {
    expect(html).toContain('class="bs-container"');
    expect(html).toContain('class="bs-block"');
  });

  it('renders Text element markup', () => {
    expect(html).toContain('class="bs-text"');
    expect(html).toContain('This page is rendered from Bricks-inspired');
  });

  it('never emits a hydration runtime for content pages', () => {
    expect(html).not.toContain('astro-island');
    expect(html).not.toContain('<script');
  });

  it('is safe on undefined content (pages without editor data)', () => {
    expect(() => renderPuckToHtml(undefined)).not.toThrow();
    expect(renderPuckToHtml(undefined)).not.toContain('bs-section');
  });
});
