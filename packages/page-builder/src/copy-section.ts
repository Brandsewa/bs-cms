import type { ComponentData } from '@puckeditor/core';
import type { PuckData } from './types.js';

export interface ClonedSection {
  section: ComponentData;
  zones: Record<string, ComponentData[]>;
}

export const SECTION_CLIPBOARD_KEY = 'bs-cms-section-clipboard';
export const SECTION_CLIPBOARD_FORMAT = 'bs-cms/section';
export const SECTION_CLIPBOARD_VERSION = 1;

export interface SectionClipboardPayload {
  format: typeof SECTION_CLIPBOARD_FORMAT;
  version: number;
  copiedAt: number;
  sourceTitle?: string;
  sectionType: string;
  section: ComponentData;
  zones: Record<string, ComponentData[]>;
}

function deepClone<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function makeBlockId(type: string, used: Set<string>): string {
  const safeType = type.replace(/[^a-zA-Z0-9_-]/g, '') || 'Block';
  for (let i = 0; i < 20; i++) {
    const rand = Math.random().toString(36).slice(2, 10);
    const candidate = `${safeType}-${rand}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  const fallback = `${safeType}-${Date.now().toString(36)}`;
  used.add(fallback);
  return fallback;
}

function collectAllIds(data: PuckData): Set<string> {
  const ids = new Set<string>();
  const scan = (items?: ComponentData[]) => {
    if (!Array.isArray(items)) return;
    for (const item of items) {
      const props = item?.props as { id?: unknown; settings?: { customId?: unknown } } | undefined;
      if (typeof props?.id === 'string' && props.id) ids.add(props.id);
      if (typeof props?.settings?.customId === 'string' && props.settings.customId.trim()) {
        ids.add(props.settings.customId.trim());
      }
    }
  };
  scan(data.content);
  if (data.zones && typeof data.zones === 'object') {
    for (const zoneItems of Object.values(data.zones)) {
      scan(zoneItems);
    }
  }
  return ids;
}

function collectNodeIds(root: ComponentData, zones: Record<string, ComponentData[]>): Set<string> {
  const ids = new Set<string>();
  const scan = (item?: ComponentData) => {
    const props = item?.props as { id?: unknown; settings?: { customId?: unknown } } | undefined;
    if (typeof props?.id === 'string' && props.id) ids.add(props.id);
    if (typeof props?.settings?.customId === 'string' && props.settings.customId.trim()) {
      ids.add(props.settings.customId.trim());
    }
  };
  scan(root);
  for (const zoneItems of Object.values(zones)) {
    if (Array.isArray(zoneItems)) {
      for (const item of zoneItems) scan(item);
    }
  }
  return ids;
}

function cloneSubtreeWithZones(
  rootItem: ComponentData,
  sourceZones: Record<string, ComponentData[]>,
  usedIds: Set<string>,
  assignNewIds: boolean,
): ClonedSection {
  const outZones: Record<string, ComponentData[]> = {};

  const cloneNode = (node: ComponentData): ComponentData => {
    const oldProps = (node.props && typeof node.props === 'object' ? node.props : {}) as Record<string, unknown>;
    const oldId = typeof oldProps.id === 'string' ? oldProps.id : '';
    const clonedProps = deepClone(oldProps);
    const nodeId = assignNewIds ? makeBlockId(node.type || 'Block', usedIds) : (oldId || makeBlockId(node.type || 'Block', usedIds));
    clonedProps.id = nodeId;

    if (assignNewIds && clonedProps.settings && typeof clonedProps.settings === 'object' && !Array.isArray(clonedProps.settings)) {
      const settings = clonedProps.settings as Record<string, unknown>;
      if (typeof settings.customId === 'string') {
        const trimmed = settings.customId.trim();
        if (trimmed && usedIds.has(trimmed)) {
          delete settings.customId;
        } else if (trimmed) {
          usedIds.add(trimmed);
        }
      }
    }

    if (oldId) {
      const prefix = `${oldId}:`;
      for (const [zoneKey, zoneItems] of Object.entries(sourceZones)) {
        if (!zoneKey.startsWith(prefix) || !Array.isArray(zoneItems)) continue;
        const zoneName = zoneKey.slice(prefix.length);
        outZones[`${nodeId}:${zoneName}`] = zoneItems.map((child) => cloneNode(child));
      }
    }

    return {
      ...deepClone(node),
      props: { ...clonedProps, id: nodeId },
    };
  };

  const clonedRoot = cloneNode(rootItem);
  return { section: clonedRoot, zones: outZones };
}

function findComponent(data: PuckData, targetId: string): ComponentData | undefined {
  if (Array.isArray(data.content)) {
    const found = data.content.find((item) => (item?.props as { id?: unknown })?.id === targetId);
    if (found) return found;
  }
  if (data.zones && typeof data.zones === 'object') {
    for (const zoneItems of Object.values(data.zones)) {
      if (!Array.isArray(zoneItems)) continue;
      const found = zoneItems.find((item) => (item?.props as { id?: unknown })?.id === targetId);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * Deep-clone a Section (or any block) together with all nested child blocks
 * across Puck `zones`, assigning fresh unique IDs so it can be inserted into
 * the same page, another existing page, or a brand-new page without collisions.
 */
export function cloneSectionSubtree(
  sourceData: PuckData,
  sectionId: string,
  targetExistingData?: PuckData,
): ClonedSection | null {
  const rootItem = findComponent(sourceData, sectionId);
  if (!rootItem) return null;

  const sourceZones = sourceData.zones && typeof sourceData.zones === 'object' ? sourceData.zones : {};
  const usedIds = collectAllIds(sourceData);
  if (targetExistingData) {
    for (const id of collectAllIds(targetExistingData)) {
      usedIds.add(id);
    }
  }

  return cloneSubtreeWithZones(rootItem, sourceZones, usedIds, true);
}

/**
 * Extract a self-contained, serializable clipboard payload for a section
 * (preserving all nested zones, props, styling, and responsive settings).
 * Does not mutate `sourceData`.
 */
export function buildSectionClipboardPayload(
  sourceData: PuckData,
  sectionId: string,
): SectionClipboardPayload | null {
  const rootItem = findComponent(sourceData, sectionId);
  if (!rootItem) return null;

  const sourceZones = sourceData.zones && typeof sourceData.zones === 'object' ? sourceData.zones : {};
  const usedIds = collectAllIds(sourceData);
  const snapshot = cloneSubtreeWithZones(rootItem, sourceZones, usedIds, false);
  const rootTitle = (sourceData.root?.props as { title?: unknown } | undefined)?.title;

  return {
    format: SECTION_CLIPBOARD_FORMAT,
    version: SECTION_CLIPBOARD_VERSION,
    copiedAt: Date.now(),
    ...(typeof rootTitle === 'string' && rootTitle.trim() ? { sourceTitle: rootTitle.trim() } : {}),
    sectionType: snapshot.section.type || 'Section',
    section: snapshot.section,
    zones: snapshot.zones,
  };
}

/**
 * Safely parse and validate a serialized section clipboard payload.
 */
export function parseSectionClipboardPayload(raw: unknown): SectionClipboardPayload | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const candidate = obj as Partial<SectionClipboardPayload>;
  if (candidate.format !== SECTION_CLIPBOARD_FORMAT) return null;
  if (typeof candidate.version !== 'number' || candidate.version !== SECTION_CLIPBOARD_VERSION) return null;
  if (!candidate.section || typeof candidate.section !== 'object' || typeof candidate.section.type !== 'string') {
    return null;
  }
  const zones = candidate.zones && typeof candidate.zones === 'object' && !Array.isArray(candidate.zones)
    ? candidate.zones
    : {};

  return {
    format: SECTION_CLIPBOARD_FORMAT,
    version: SECTION_CLIPBOARD_VERSION,
    copiedAt: typeof candidate.copiedAt === 'number' ? candidate.copiedAt : Date.now(),
    ...(typeof candidate.sourceTitle === 'string' ? { sourceTitle: candidate.sourceTitle } : {}),
    sectionType: candidate.sectionType || candidate.section.type,
    section: deepClone(candidate.section),
    zones: deepClone(zones),
  };
}

/**
 * Instantiate a fresh cloned section from a clipboard payload, assigning
 * unique IDs that do not collide with `targetExistingData` or the payload itself.
 * Safe to call repeatedly on the same payload without mutating it.
 */
export function instantiateSectionFromPayload(
  payload: SectionClipboardPayload,
  targetExistingData?: PuckData,
): ClonedSection {
  const usedIds = collectNodeIds(payload.section, payload.zones);
  if (targetExistingData) {
    for (const id of collectAllIds(targetExistingData)) {
      usedIds.add(id);
    }
  }
  return cloneSubtreeWithZones(payload.section, payload.zones, usedIds, true);
}

/** Insert a cloned section directly after `afterSectionId` inside `data`. */
export function insertSectionAfterInPuckData(
  data: PuckData,
  afterSectionId: string,
  cloned: ClonedSection,
): PuckData {
  const content = Array.isArray(data.content) ? [...data.content] : [];
  const idx = content.findIndex((item) => (item?.props as { id?: unknown })?.id === afterSectionId);
  if (idx >= 0) {
    content.splice(idx + 1, 0, cloned.section);
  } else {
    content.push(cloned.section);
  }
  return {
    ...data,
    content,
    zones: {
      ...(data.zones ?? {}),
      ...cloned.zones,
    },
  };
}

/** Append a cloned section (and its nested zones) to the end of `targetData`. */
export function appendSectionToPuckData(
  targetData: PuckData,
  cloned: ClonedSection,
): PuckData {
  const content = Array.isArray(targetData.content) ? [...targetData.content, cloned.section] : [cloned.section];
  return {
    ...targetData,
    content,
    zones: {
      ...(targetData.zones ?? {}),
      ...cloned.zones,
    },
  };
}
