import { describe, it, expect } from 'vitest';
import { sanitizePuckData, componentTypes } from '../src/index.js';

const textRow = (id?: string) => ({
  type: 'Text',
  props: { settings: { text: 'Hello', tag: 'p' }, ...(id ? { id } : {}) },
});

describe('sanitizePuckData', () => {
  it('returns empty page data for null, undefined and scalars', () => {
    const empty = { root: {}, content: [] };
    expect(sanitizePuckData(null)).toEqual(empty);
    expect(sanitizePuckData(undefined)).toEqual(empty);
    expect(sanitizePuckData(42)).toEqual(empty);
    expect(sanitizePuckData('nope')).toEqual(empty);
    expect(sanitizePuckData(true)).toEqual(empty);
  });

  it('drops rows with unknown types', () => {
    const data = {
      root: {},
      content: [textRow('a'), { type: 'Bogus', props: { id: 'b' } }, textRow('c')],
    };
    const out = sanitizePuckData(data);
    expect(out.content).toHaveLength(2);
    expect(JSON.stringify(out)).not.toContain('Bogus');
  });

  it('drops rows without a usable type', () => {
    const out = sanitizePuckData({ content: [{ props: { id: 'x' } }, { type: 5 }, 'nope', null] });
    expect(out.content).toEqual([]);
  });

  it('generates `${type}-${index}` ids when missing', () => {
    const out = sanitizePuckData({ content: [textRow(), textRow()] });
    expect(out.content[0]?.props?.id).toBe('Text-0');
    expect(out.content[1]?.props?.id).toBe('Text-1');
  });

  it('regenerates empty or non-string ids', () => {
    const out = sanitizePuckData({
      content: [textRow(''), { type: 'Text', props: { id: 99 } }],
    });
    expect(out.content[0]?.props?.id).toBe('Text-0');
    expect(out.content[1]?.props?.id).toBe('Text-1');
  });

  it('keeps existing string ids', () => {
    const out = sanitizePuckData({ content: [textRow('my-text')] });
    expect(out.content[0]?.props?.id).toBe('my-text');
  });

  it('defaults missing props to an object', () => {
    const out = sanitizePuckData({ content: [{ type: 'Text' }] });
    expect(out.content).toHaveLength(1);
    expect(out.content[0]?.props).toEqual({ id: 'Text-0' });
  });

  it('treats non-array content as empty', () => {
    expect(sanitizePuckData({ content: 'nope' }).content).toEqual([]);
    expect(sanitizePuckData({ content: { 0: textRow('a') } }).content).toEqual([]);
    expect(sanitizePuckData({}).content).toEqual([]);
  });

  it('passes root through only when it is an object', () => {
    expect(sanitizePuckData({ root: { title: 'Page' } }).root).toEqual({ title: 'Page' });
    expect(sanitizePuckData({ root: 'nope' }).root).toEqual({});
    expect(sanitizePuckData({ root: [1, 2] }).root).toEqual({});
    expect(sanitizePuckData({}).root).toEqual({});
  });

  it('filters zone contents and ignores non-object zones', () => {
    const data = {
      content: [textRow('main-page')],
      zones: {
        'sidebar': [{ type: 'Text', props: { settings: { text: 'x' } } }, { type: 'Nope' }, 7],
        'broken': 'nope',
      },
    };
    const out = sanitizePuckData(data);
    expect(out.zones?.['sidebar']).toHaveLength(1);
    expect(out.zones?.['sidebar']?.[0]?.props?.id).toBe('Text-0');
    expect(out.zones?.['broken']).toEqual([]);

    expect(sanitizePuckData({ zones: 'nope' }).zones).toBeUndefined();
    expect(sanitizePuckData({}).zones).toBeUndefined();
  });

  it('honors a custom known-type list', () => {
    const data = { content: [textRow('a'), { type: 'Custom', props: { id: 'b' } }] };
    const out = sanitizePuckData(data, ['Custom']);
    expect(out.content).toHaveLength(1);
    expect(out.content[0]?.type).toBe('Custom');
  });

  it('never throws on hostile input', () => {
    const hostile = {
      content: [
        {
          get type(): string {
            throw new Error('boom');
          },
        },
      ],
    };
    expect(() => sanitizePuckData(hostile)).not.toThrow();
    expect(sanitizePuckData(hostile)).toEqual({ root: {}, content: [] });
  });

  it('sanitizes script tags and inline event handlers in Text blocks', () => {
    const data = {
      content: [
        {
          type: 'Text',
          props: {
            id: 'txt-1',
            settings: {
              text: '<p>Hello</p><script>alert("xss")</script><img src="x" onerror="stealCookie()" /><a href="javascript:alert(1)">link</a>',
            },
          },
        },
      ],
    };
    const out = sanitizePuckData(data);
    const html = (out.content[0]?.props?.settings as { text: string })?.text;
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror=');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('<p>Hello</p>');
    expect(html).toContain('<img src="x" />');
    expect(html).toContain('<a href="#">link</a>');
  });

  it('strips slash-separated event handlers, svg/iframe tags, and entity-obfuscated javascript URIs', () => {
    const data = {
      content: [
        {
          type: 'Text',
          props: {
            id: 'txt-xss',
            settings: {
              text: '<svg/onload="alert(1)"><img src=x/onerror=alert(2)><iframe srcdoc="x"></iframe><a href="&#106;avascript:alert(3)">click</a>',
            },
          },
        },
      ],
    };
    const out = sanitizePuckData(data);
    const html = (out.content[0]?.props?.settings as { text: string })?.text;
    expect(html).not.toContain('<svg');
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('onload');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('&#106;avascript:');
    expect(html).toContain('<a href="#">click</a>');
  });

  it('covers all eighteen page-builder element types and strips unsafe ImageBlock urls', () => {
    expect([...componentTypes].sort()).toEqual(
      [
        'Section',
        'Container',
        'Block',
        'Heading',
        'Text',
        'RichText',
        'Button',
        'Icon',
        'ImageBlock',
        'Video',
        'Divider',
        'Spacer',
        'Accordion',
        'Tabs',
        'NavMenu',
        'ContactForm',
        'CollectionLoop',
        'CustomHtml',
        'DynamicField',
        'Logo',
        'IconBoxes',
        'IconList',
        'HeroSlider',
        'Slider',
        'ImageGallery',
        'Testimonials',
        'ShareButton',
      ].sort(),
    );

    const out = sanitizePuckData({
      content: [
        { type: 'ImageBlock', props: { id: 'img-bad', src: 'javascript:alert(1)', alt: 'bad' } },
        { type: 'ImageBlock', props: { id: 'img-ok', src: 'https://example.com/photo.webp', alt: 'ok' } },
        { type: 'ContactForm', props: { id: 'cf-1', formHandle: 'contact-us' } },
      ],
    });
    expect(out.content).toHaveLength(3);
    expect(out.content[0]?.props?.['src']).toBe('');
    expect(out.content[1]?.props?.['src']).toBe('https://example.com/photo.webp');
    expect(out.content[2]?.type).toBe('ContactForm');
  });
});
