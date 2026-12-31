import type { ComponentData } from '@puckeditor/core';
import type { PuckData } from './types.js';

export interface ClonedSection {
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
      const id = (item?.props as { id?: unknown } | undefined)?.id;
      if (typeof id === 'string' && id) ids.add(id);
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

  const outZones: Record<string, ComponentData[]> = {};

  const cloneNode = (node: ComponentData): ComponentData => {
    const oldProps = (node.props && typeof node.props === 'object' ? node.props : {}) as Record<string, unknown>;
    const oldId = typeof oldProps.id === 'string' ? oldProps.id : '';
    const newId = makeBlockId(node.type || 'Block', usedIds);
    const clonedProps = { ...deepClone(oldProps), id: newId };

    if (oldId) {
      const prefix = `${oldId}:`;
      for (const [zoneKey, zoneItems] of Object.entries(sourceZones)) {
        if (!zoneKey.startsWith(prefix) || !Array.isArray(zoneItems)) continue;
        const zoneName = zoneKey.slice(prefix.length);
        outZones[`${newId}:${zoneName}`] = zoneItems.map((child) => cloneNode(child));
      }
    }

    return {
      ...deepClone(node),
      props: clonedProps,
    };
  };

  const clonedRoot = cloneNode(rootItem);
  return { section: clonedRoot, zones: outZones };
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
