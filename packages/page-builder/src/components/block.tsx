import type { ElementType } from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { DropZone } from '@puckeditor/core';
import { BricksLayoutInspector } from './bricks-controls/layout-inspector.js';
import {
  type LayoutSettings,
  defaultBlockSettings,
  computeLayoutStyles,
} from './layout-common.js';

export interface BlockProps {
  settings: LayoutSettings;
}

/**
 * Bricks-inspired Block Element for BS CMS Page Builder.
 * Versatile flex / column block for building cards, column items, sidebars,
 * and nested layout units.
 */
export const Block: ComponentConfig<BlockProps> = {
  label: 'Block',
  fields: {
    settings: {
      type: 'custom',
      label: 'Block Settings',
      render: ({ value, onChange, readOnly }) => (
        <BricksLayoutInspector
          type="block"
          value={value as LayoutSettings}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    },
  },
  defaultProps: {
    settings: defaultBlockSettings,
  },
  render: ({ id, settings: rawSettings }) => {
    const s: LayoutSettings = {
      ...defaultBlockSettings,
      ...(rawSettings || {}),
    };

    const rawTag = s.tag || defaultBlockSettings.tag || 'div';
    const Tag: ElementType = rawTag;
    const style = computeLayoutStyles(s, 'block');
    const classes = [
      'bs-block',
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
