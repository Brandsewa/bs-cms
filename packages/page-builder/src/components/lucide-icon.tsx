import React from 'react';
import { icons, type LucideProps } from 'lucide-react';

export interface LucideIconProps extends React.SVGAttributes<SVGSVGElement> {
  name?: string;
  size?: number | string;
  color?: string;
  strokeWidth?: number | string;
  className?: string;
  style?: React.CSSProperties;
}

/** Convert kebab-case or space-separated name to PascalCase for Lucide dictionary lookup. */
export function toPascalCase(name: string): string {
  if (!name) return '';
  return name
    .split(/[-_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

/** Convert PascalCase to kebab-case. */
export function toKebabCase(name: string): string {
  if (!name) return '';
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase();
}

/**
 * Fast lookup map indexing all 1,800+ Lucide icons by:
 * - PascalCase (e.g. 'ArrowRight', 'ArrowDownAZ')
 * - lowercase (e.g. 'arrowright', 'arrowdownaz')
 * - kebab-case (e.g. 'arrow-right', 'arrow-down-az')
 */
type LucideComponent = React.ComponentType<LucideProps>;

let iconLookupMap: Map<string, LucideComponent> | null = null;
function getIconMap(): Map<string, LucideComponent> {
  if (iconLookupMap) {
    return iconLookupMap;
  }
  const map = new Map<string, LucideComponent>();
  const rawIcons = icons as Record<string, LucideComponent>;
  for (const [key, comp] of Object.entries(rawIcons)) {
    map.set(key, comp);
    map.set(key.toLowerCase(), comp);
    map.set(toKebabCase(key), comp);
  }
  iconLookupMap = map;
  return map;
}

/**
 * High-performance, memoized Lucide icon renderer.
 * Accepts either kebab-case ('arrow-right') or PascalCase ('ArrowRight') names.
 * Falls back gracefully if an icon name is invalid or unknown.
 */
export const LucideIcon = React.memo(function LucideIcon({
  name,
  size = 24,
  color,
  strokeWidth = 2,
  className,
  style,
  ...rest
}: LucideIconProps) {
  if (!name) {
    return null;
  }

  const map = getIconMap();
  const IconComponent =
    map.get(name) ||
    map.get(name.toLowerCase()) ||
    map.get(toPascalCase(name)) ||
    map.get('CircleQuestionMark');

  if (!IconComponent) {
    return null;
  }

  return (
    <IconComponent
      size={size}
      color={color || 'currentColor'}
      strokeWidth={strokeWidth}
      className={className}
      style={style}
      {...rest}
    />
  );
});

/**
 * Return an array of all available Lucide icon names in kebab-case format.
 * Memoized for instant search without recalculation.
 */
let cachedKebabNames: string[] | null = null;
export function getAllIconNames(): string[] {
  if (cachedKebabNames) {
    return cachedKebabNames;
  }
  const rawKeys = Object.keys(icons);
  cachedKebabNames = rawKeys.map((key) => toKebabCase(key));
  return cachedKebabNames;
}
