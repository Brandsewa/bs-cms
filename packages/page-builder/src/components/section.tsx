import type { ElementType } from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { DropZone } from '@puckeditor/core';
import { BricksLayoutInspector } from './bricks-controls/layout-inspector.js';
import {
  type LayoutSettings,
  defaultSectionSettings,
  computeLayoutStyles,
  layoutClassNames,
} from './layout-common.js';

export interface SectionProps {
  settings: LayoutSettings;
}

/**
 * Bricks-inspired Section Element for BS CMS Page Builder.
 * Semantic top-level layout wrapper (<section>, <header>, <footer>, <main>, <div>)
 * with full-width layout, generous vertical padding, responsive flexbox direction,
 * backgrounds, borders, and a nested DropZone for Containers and content elements.
 */
export const Section: ComponentConfig<SectionProps> = {
  label: 'Section',
  // Inline: Puck doesn't wrap this block in its own element, so in a row layout the block's
  // width/flex settings apply to the actual flex item (fixes collapsed columns in the editor).
  inline: true,
  fields: {
    settings: {
      type: 'custom',
      label: 'Section Settings',
      render: ({ value, onChange, readOnly }) => (
        <BricksLayoutInspector
          type="section"
          value={value as LayoutSettings}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    },
  },
  defaultProps: {
    settings: defaultSectionSettings,
  },
  render: ({ id, settings: rawSettings, puck }) => {
    const s: LayoutSettings = {
      ...defaultSectionSettings,
      ...(rawSettings || {}),
    };

    const rawTag = s.tag || defaultSectionSettings.tag || 'section';
    const Tag: ElementType = rawTag;
    const style = computeLayoutStyles(s, 'section');
    const classes = layoutClassNames(s, 'section');
    const domId = s.customId || id;

    const linkProps =
      (rawTag as string) === 'a' && s.link
        ? {
            href: s.link,
            target: s.linkTarget,
            rel: s.linkTarget === '_blank' ? 'noopener noreferrer' : undefined,
          }
        : {};

    return (
      <DropZone
        zone="default"
        as={Tag}
        id={domId}
        className={classes}
        style={style}
        {...linkProps}
        ref={puck?.dragRef ?? undefined}
      />
    );
  },
};
