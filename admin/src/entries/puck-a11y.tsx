import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useGetPuck } from '@puckeditor/core';
import type { Config, Data, PuckAction } from '@puckeditor/core';

/**
 * Page-builder accessibility (review P3-1, P3-2):
 * - `PuckDrawerItem`: every palette item gets an "Add" button, so blocks can be inserted by
 *   click or keyboard, not only by drag-and-drop.
 * - `describePuckAction` + `usePuckAnnouncer`: plain-language screen-reader announcements
 *   ("Heading added.") instead of dnd-kit's "Draggable item Section-09bb… was dropped over
 *   droppable target _r_2j_", whose live regions are silenced.
 */

export const ROOT_ZONE = 'root:default-zone';
const LAYOUT_TYPES = new Set(['Section', 'Container', 'Block']);

type AnyData = Pick<Data, 'content'> & { zones?: Record<string, Data['content']> };

function itemAt(data: AnyData | undefined, zone: string | undefined, index: number | undefined) {
  if (!data || index === undefined || index < 0) return undefined;
  const list = !zone || zone === ROOT_ZONE ? data.content : data.zones?.[zone];
  return list?.[index];
}

function labelFor(config: Config, type: string | undefined): string {
  if (!type) return 'Block';
  return (config.components?.[type] as { label?: string } | undefined)?.label || type;
}

/** Plain-language description of an editor action for screen readers, or null to stay quiet. */
export function describePuckAction(action: PuckAction, data: AnyData | undefined, prevData: AnyData | undefined, config: Config): string | null {
  switch (action.type) {
    case 'insert':
      return `${labelFor(config, action.componentType)} added.`;
    case 'remove':
      return `${labelFor(config, itemAt(prevData, action.zone, action.index)?.type)} removed.`;
    case 'duplicate':
      return `${labelFor(config, itemAt(prevData, action.sourceZone, action.sourceIndex)?.type)} duplicated.`;
    case 'move':
    case 'reorder':
      return `${labelFor(config, itemAt(data, action.destinationZone, action.destinationIndex)?.type)} moved.`;
    default:
      return null;
  }
}

/**
 * A polite live region that speaks `message`, and silences dnd-kit's own live regions
 * (they announce internal IDs). Render the returned node once inside the editor.
 */
export function usePuckAnnouncer(): { announce: (message: string) => void; region: ReactNode } {
  const [message, setMessage] = useState('');

  useEffect(() => {
    const quiet = (root: ParentNode) =>
      root.querySelectorAll?.('[id^="dnd-kit-announcement"]').forEach((el) => el.setAttribute('aria-live', 'off'));
    quiet(document);
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        r.addedNodes.forEach((node) => {
          if (!(node instanceof Element)) return;
          if (node.id.startsWith('dnd-kit-announcement')) node.setAttribute('aria-live', 'off');
          quiet(node);
        });
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const announce = (text: string) => {
    // Clear first so repeating the same message is announced again.
    setMessage('');
    window.setTimeout(() => setMessage(text), 30);
  };

  const region = (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="puck-announcer">
      {message}
    </div>
  );

  return { announce, region };
}

/**
 * Palette item with an "Add" button: inserts the block after the selected block (or inside it,
 * if it's a Section/Container/Block), or at the end of the page when nothing is selected.
 */
export function PuckDrawerItem({ children, name }: { children: ReactNode; name: string }) {
  const getPuck = useGetPuck();

  const add = () => {
    const { appState, dispatch, selectedItem, getSelectorForId } = getPuck();
    let zone = ROOT_ZONE;
    let index = appState.data.content.length;

    if (selectedItem) {
      const selector = getSelectorForId(String(selectedItem.props.id));
      if (LAYOUT_TYPES.has(selectedItem.type)) {
        zone = `${selectedItem.props.id}:default`;
        index = (appState.data.zones?.[zone] ?? []).length;
      } else if (selector) {
        zone = selector.zone || ROOT_ZONE;
        index = selector.index + 1;
      }
    }

    dispatch({ type: 'insert', componentType: name, destinationIndex: index, destinationZone: zone });
    dispatch({ type: 'setUi', ui: { itemSelector: { index, zone } } });
  };

  const label = labelFor(getPuck().config, name);

  return (
    <div className="bs-drawer-item">
      <div className="bs-drawer-item__drag">{children}</div>
      <button type="button" className="bs-drawer-item__add" onClick={add} aria-label={`Add ${label}`} title={`Add ${label}`}>
        +
      </button>
    </div>
  );
}
