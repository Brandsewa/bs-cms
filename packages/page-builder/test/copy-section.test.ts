import { describe, expect, it } from 'vitest';
import {
  SECTION_CLIPBOARD_FORMAT,
  appendSectionToPuckData,
  buildSectionClipboardPayload,
  cloneSectionSubtree,
  insertSectionAfterInPuckData,
  instantiateSectionFromPayload,
  parseSectionClipboardPayload,
} from '../src/copy-section.js';
import type { PuckData } from '../src/types.js';

describe('copy-section helpers', () => {
  const samplePage = {
    root: { props: { title: 'Home', theme: { colors: { primary: '#1e3d2b' } } } },
    content: [
      {
        type: 'Section',
        props: {
          id: 'Section-1',
          settings: {
            customId: 'hero-banner',
            backgroundColor: '#f7f5ee',
            flexDirection: 'column',
            responsive: { mobile: { padding: { top: '24', bottom: '24', unit: 'px' } } },
          },
        },
      },
      {
        type: 'Section',
        props: { id: 'Section-2', settings: {} },
      },
    ],
    zones: {
      'Section-1:default': [
        { type: 'Container', props: { id: 'Container-1', settings: { flexDirection: 'row', columnGap: '16' } } },
      ],
      'Container-1:default': [
        { type: 'Heading', props: { id: 'Heading-1', settings: { text: 'Hello' } } },
      ],
    },
  } as unknown as PuckData;

  it('deep-clones a section and all nested zones with fresh unique IDs and preserves settings', () => {
    const cloned = cloneSectionSubtree(samplePage, 'Section-1');
    expect(cloned).not.toBeNull();
    const newSecProps = cloned!.section.props as unknown as {
      id: string;
      settings: { customId?: string; backgroundColor: string; responsive?: { mobile?: { padding?: { top: string } } } };
    };
    expect(newSecProps.id).not.toBe('Section-1');
    expect(newSecProps.settings.customId).toBeUndefined();
    expect(newSecProps.settings.backgroundColor).toBe('#f7f5ee');
    expect(newSecProps.settings.responsive?.mobile?.padding?.top).toBe('24');

    const newSecZone = cloned!.zones[`${newSecProps.id}:default`];
    expect(newSecZone).toHaveLength(1);
    const newContainer = newSecZone![0]!;
    const newContainerId = (newContainer.props as { id: string }).id;
    expect(newContainerId).not.toBe('Container-1');
    expect((newContainer.props as unknown as { settings: { flexDirection: string; columnGap: string } }).settings).toMatchObject({
      flexDirection: 'row',
      columnGap: '16',
    });

    const newContainerZone = cloned!.zones[`${newContainerId}:default`];
    expect(newContainerZone).toHaveLength(1);
    const newHeading = newContainerZone![0]!;
    expect((newHeading.props as { id: string }).id).not.toBe('Heading-1');
    expect((newHeading.props as unknown as { settings: { text: string } }).settings.text).toBe('Hello');

    // Original section remains untouched
    const originalSettings = (samplePage.content[0]!.props as unknown as { settings: { customId?: string; backgroundColor: string } }).settings;
    expect(originalSettings.customId).toBe('hero-banner');
    expect(originalSettings.backgroundColor).toBe('#f7f5ee');
  });

  it('inserts a duplicated section immediately after the source section', () => {
    const cloned = cloneSectionSubtree(samplePage, 'Section-1')!;
    const next = insertSectionAfterInPuckData(samplePage, 'Section-1', cloned);
    expect(next.content).toHaveLength(3);
    expect((next.content[0]!.props as { id: string }).id).toBe('Section-1');
    expect((next.content[1]!.props as { id: string }).id).toBe((cloned.section.props as { id: string }).id);
    expect((next.content[2]!.props as { id: string }).id).toBe('Section-2');
  });

  it('appends a cloned section cleanly to another page without mutating target content', () => {
    const target: PuckData = {
      root: { props: { title: 'About' } },
      content: [{ type: 'Section', props: { id: 'Section-existing', settings: {} } }],
      zones: {},
    };
    const cloned = cloneSectionSubtree(samplePage, 'Section-1', target)!;
    const next = appendSectionToPuckData(target, cloned);
    expect(next.content).toHaveLength(2);
    expect((next.content[0]!.props as { id: string }).id).toBe('Section-existing');
    expect(Object.keys(next.zones ?? {})).toHaveLength(2);
    expect(target.content).toHaveLength(1);
  });

  it('serializes and parses a clipboard payload and generates fresh unique IDs on every paste', () => {
    const payload = buildSectionClipboardPayload(samplePage, 'Section-1');
    expect(payload).not.toBeNull();
    expect(payload!.format).toBe(SECTION_CLIPBOARD_FORMAT);
    expect(payload!.sourceTitle).toBe('Home');

    const json = JSON.stringify(payload);
    const parsed = parseSectionClipboardPayload(json);
    expect(parsed).not.toBeNull();
    expect(parseSectionClipboardPayload('not-json')).toBeNull();
    expect(parseSectionClipboardPayload({ format: 'wrong', version: 1 })).toBeNull();

    const emptyNewPage: PuckData = {
      root: { props: { title: 'New Page' } },
      content: [],
      zones: {},
    };
    const paste1 = instantiateSectionFromPayload(parsed!, emptyNewPage);
    const withPaste1 = appendSectionToPuckData(emptyNewPage, paste1);
    const paste2 = instantiateSectionFromPayload(parsed!, withPaste1);
    const withPaste2 = appendSectionToPuckData(withPaste1, paste2);

    const id1 = (paste1.section.props as { id: string }).id;
    const id2 = (paste2.section.props as { id: string }).id;
    expect(id1).not.toBe('Section-1');
    expect(id2).not.toBe('Section-1');
    expect(id1).not.toBe(id2);
    expect(withPaste2.content).toHaveLength(2);
    expect(Object.keys(withPaste2.zones ?? {})).toHaveLength(4);
  });
});
