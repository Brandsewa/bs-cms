import type { ElementType } from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { DropZone } from '@puckeditor/core';
import { BricksLayoutInspector } from './bricks-controls/layout-inspector.js';
import {
  type LayoutSettings,
  defaultSectionSettings,
  computeLayoutStyles,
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
  render: ({ id, settings: rawSettings }) => {
    const s: LayoutSettings = {
      ...defaultSectionSettings,
      ...(rawSettings || {}),
    };

    const rawTag = s.tag || defaultSectionSettings.tag || 'section';
    const Tag: ElementType = rawTag;
    const style = computeLayoutStyles(s, 'section');
    const classes = [
      'bs-section',
      s.deferRendering ? 'bs-section--deferred' : '',
      s.revealAnimation === 'fade-up' ? 'bs-reveal-fade-up' : '',
      s.customClass,
    ]
      .filter(Boolean)
      .join(' ');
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
      />
    );
  },
};
