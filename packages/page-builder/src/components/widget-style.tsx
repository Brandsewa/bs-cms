import type React from 'react';
import type { Field } from '@puckeditor/core';
import { computeLayoutStyles, type LayoutSettings } from './layout-common.js';
import { BricksLayoutInspector } from './bricks-controls/layout-inspector.js';

/**
 * Shared Style & Responsive inspector field for widgets (Desktop/Tablet/Mobile +
 * Layout, Spacing, Sizing, Background, Borders & Shadow, Typography, Custom CSS).
 */
export const widgetStyleField: Field<LayoutSettings | undefined> = {
  type: 'custom',
  label: 'Style & Responsive',
  render: ({ value, onChange, readOnly }) => (
    <BricksLayoutInspector
      type="block"
      styleOnly
      value={value || {}}
      onChange={onChange}
      readOnly={readOnly}
    />
  ),
};

/** Resolve root `id`, `customClass`, and inline `style` from widget `settings`. */
export function resolveWidgetRoot(
  id: string,
  settings?: LayoutSettings,
): {
  rootId: string;
  extraClass: string | undefined;
  rootStyle: React.CSSProperties | undefined;
} {
  if (!settings) {
    return { rootId: id, extraClass: undefined, rootStyle: undefined };
  }
  const rootId = settings.customId?.trim() || id;
  const extraClass = settings.customClass?.trim() || undefined;
  const computed = computeLayoutStyles(settings, 'widget');
  const rootStyle = Object.keys(computed).length > 0 ? computed : undefined;
  return { rootId, extraClass, rootStyle };
}
