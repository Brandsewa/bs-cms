import { describe, expect, it } from 'vitest';
import type { Config } from '@puckeditor/core';
import { describePuckAction, ROOT_ZONE } from './puck-a11y';

const config = {
  components: {
    Heading: { label: 'Heading', render: () => null },
    Section: { label: 'Section', render: () => null },
    Text: { label: 'Text', render: () => null },
  },
} as unknown as Config;

const data = {
  content: [{ type: 'Section', props: { id: 'Section-1' } }],
  zones: { 'Section-1:default': [{ type: 'Text', props: { id: 'Text-1' } }] },
};

describe('screen-reader announcements for editor actions', () => {
  it('uses widget labels, never internal IDs', () => {
    expect(describePuckAction({ type: 'insert', componentType: 'Heading', destinationIndex: 0, destinationZone: ROOT_ZONE }, data, data, config)).toBe('Heading added.');
    expect(describePuckAction({ type: 'remove', index: 0, zone: 'Section-1:default' }, data, data, config)).toBe('Text removed.');
    expect(describePuckAction({ type: 'duplicate', sourceIndex: 0, sourceZone: ROOT_ZONE }, data, data, config)).toBe('Section duplicated.');
    expect(
      describePuckAction(
        { type: 'move', sourceIndex: 0, sourceZone: ROOT_ZONE, destinationIndex: 0, destinationZone: 'Section-1:default' },
        data,
        data,
        config
      )
    ).toBe('Text moved.');
  });

  it('stays quiet for non-structural actions', () => {
    expect(describePuckAction({ type: 'setUi', ui: {} }, data, data, config)).toBeNull();
  });
});
