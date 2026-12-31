import { describe, expect, it } from 'vitest';
import {
  appendSectionToPuckData,
  cloneSectionSubtree,
  insertSectionAfterInPuckData,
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
          settings: { backgroundColor: '#f7f5ee', flexDirection: 'column' },
        },
      },
      {
        type: 'Section',
        props: { id: 'Section-2', settings: {} },
      },
    ],
    zones: {
      'Section-1:default': [
        { type: 'Container', props: { id: 'Container-1', settings: {} } },
      ],
      'Container-1:default': [
        { type: 'Heading', props: { id: 'Heading-1', settings: { text: 'Hello' } } },
      ],
    },
  } as unknown as PuckData;

  it('deep-clones a section and all nested zones with fresh unique IDs', () => {
    const cloned = cloneSectionSubtree(samplePage, 'Section-1');
    expect(cloned).not.toBeNull();
    const newSecId = (cloned!.section.props as { id: string }).id;
    expect(newSecId).not.toBe('Section-1');
    expect((cloned!.section.props as unknown as { settings: { backgroundColor: string } }).settings.backgroundColor).toBe('#f7f5ee');

    const newSecZone = cloned!.zones[`${newSecId}:default`];
    expect(newSecZone).toHaveLength(1);
    const newContainerId = (newSecZone![0]!.props as { id: string }).id;
    expect(newContainerId).not.toBe('Container-1');

    const newContainerZone = cloned!.zones[`${newContainerId}:default`];
    expect(newContainerZone).toHaveLength(1);
    const newHeading = newContainerZone![0]!;
    expect((newHeading.props as { id: string }).id).not.toBe('Heading-1');
    expect((newHeading.props as unknown as { settings: { text: string } }).settings.text).toBe('Hello');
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
});
