import { useEffect, useState } from 'react';
import {
  SECTION_CLIPBOARD_KEY,
  parseSectionClipboardPayload,
  type SectionClipboardPayload,
} from '@bs/page-builder';

const CLIPBOARD_EVENT = 'bs-section-clipboard-change';

/** Read the currently copied section from persistent storage, or null. */
export function loadSectionFromClipboard(): SectionClipboardPayload | null {
  try {
    const raw = window.localStorage.getItem(SECTION_CLIPBOARD_KEY);
    if (!raw) return null;
    return parseSectionClipboardPayload(raw);
  } catch {
    return null;
  }
}

/** Save a serialized section payload to localStorage (and best-effort system clipboard). */
export function saveSectionToClipboard(payload: SectionClipboardPayload): boolean {
  try {
    const json = JSON.stringify(payload);
    window.localStorage.setItem(SECTION_CLIPBOARD_KEY, json);
    window.dispatchEvent(new CustomEvent(CLIPBOARD_EVENT, { detail: payload }));
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(json).catch(() => {
        // Ignore clipboard permission errors; localStorage already holds the payload.
      });
    }
    return true;
  } catch {
    return false;
  }
}

/** Clear the copied section from persistent storage. */
export function clearSectionClipboard(): void {
  try {
    window.localStorage.removeItem(SECTION_CLIPBOARD_KEY);
    window.dispatchEvent(new CustomEvent(CLIPBOARD_EVENT, { detail: null }));
  } catch {
    // ignore storage errors
  }
}

/** React hook that stays in sync with copied sections across components and tabs. */
export function useSectionClipboard(): SectionClipboardPayload | null {
  const [payload, setPayload] = useState<SectionClipboardPayload | null>(() => loadSectionFromClipboard());

  useEffect(() => {
    const onLocalChange = (event: Event) => {
      const detail = (event as CustomEvent<SectionClipboardPayload | null>).detail;
      setPayload(detail ? parseSectionClipboardPayload(detail) : null);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SECTION_CLIPBOARD_KEY) {
        setPayload(loadSectionFromClipboard());
      }
    };
    window.addEventListener(CLIPBOARD_EVENT, onLocalChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CLIPBOARD_EVENT, onLocalChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return payload;
}
