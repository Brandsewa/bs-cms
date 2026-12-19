import { describe, it, expect } from 'vitest';
import { createPuckConfig, puckConfig, componentTypes } from '../src/index.js';

interface SimpleComponent {
  fields?: Record<string, unknown>;
  defaultProps?: Record<string, unknown>;
}

interface SimpleConfig {
  components: Record<string, SimpleComponent>;
  categories?: Record<string, { title?: string; components?: string[] }>;
}

describe('puckConfig', () => {
  it('contains exactly the Bricks element component keys', () => {
    const config = puckConfig as unknown as SimpleConfig;
    expect(Object.keys(config.components).sort()).toEqual([...componentTypes].sort());
  });

  it('organizes components into Layout, Basic, and Interactive categories', () => {
    const config = puckConfig as unknown as SimpleConfig;
    expect(config.categories).toBeDefined();
    expect(config.categories?.['layout']?.components).toEqual(['Section', 'Container', 'Block']);
    expect(config.categories?.['basic']?.components).toEqual([
      'Heading',
      'Text',
      'RichText',
      'Button',
      'Icon',
      'ImageBlock',
      'Logo',
      'IconBoxes',
      'IconList',
      'Video',
      'Divider',
      'Spacer',
    ]);
    expect(config.categories?.['interactive']?.components).toEqual([
      'Accordion',
      'Tabs',
      'HeroSlider',
      'Slider',
      'ImageGallery',
      'Testimonials',
      'ShareButton',
      'NavMenu',
      'ContactForm',
      'CollectionLoop',
      'CustomHtml',
      'DynamicField',
    ]);
  });

  it('injects custom imageField into ImageBlock when provided', () => {
    const customField = { type: 'text' as const, label: 'Media Picker' };
    const config = createPuckConfig({ imageField: customField }) as unknown as SimpleConfig;
    expect(config.components['ImageBlock']?.fields?.['src']).toEqual(customField);
  });

  it('gives every component default props', () => {
    const config = puckConfig as unknown as SimpleConfig;
    for (const type of componentTypes) {
      const component = config.components[type];
      expect(component?.defaultProps, `${type} lacks defaultProps`).toBeTruthy();
      expect(
        Object.keys(component?.defaultProps ?? {}).length,
        `${type} has empty defaultProps`
      ).toBeGreaterThan(0);
    }
  });

  it('createPuckConfig() with no options matches the default config', () => {
    const config = createPuckConfig() as unknown as SimpleConfig;
    expect(Object.keys(config.components).sort()).toEqual([...componentTypes].sort());
  });
});
