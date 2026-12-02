import type { ElementType } from 'react';
import type { ComponentConfig } from '@puckeditor/core';
import { DropZone } from '@puckeditor/core';
import { BricksLayoutInspector } from './bricks-controls/layout-inspector.js';
import {
  type LayoutSettings,
  defaultContainerSettings,
  computeLayoutStyles,
  layoutClassNames,
} from './layout-common.js';

export interface ContainerProps {
  settings: LayoutSettings;
}

/**
 * Bricks-inspired Container Element for BS CMS Page Builder.
 * Standard constrained width layout element (defaults to 1200px max-width,
 * auto horizontal centering, flexbox layout) housing Blocks, Cards, Text, and Media.
 */
export const Container: ComponentConfig<ContainerProps> = {
  label: 'Container',
  // Inline: Puck doesn't wrap this block in its own element, so in a row layout the block's
  // width/flex settings apply to the actual flex item (fixes collapsed columns in the editor).
  inline: true,
  fields: {
    settings: {
      type: 'custom',
      label: 'Container Settings',
      render: ({ value, onChange, readOnly }) => (
        <BricksLayoutInspector
          type="container"
          value={value as LayoutSettings}
          onChange={onChange}
          readOnly={readOnly}
        />
      ),
    },
  },
  defaultProps: {
    settings: defaultContainerSettings,
  },
  render: ({ id, settings: rawSettings, puck }) => {
    const s: LayoutSettings = {
      ...defaultContainerSettings,
      ...(rawSettings || {}),
    };

    const rawTag = s.tag || defaultContainerSettings.tag || 'div';
    const Tag: ElementType = rawTag;
    const style = computeLayoutStyles(s, 'container');
    const classes = layoutClassNames(s, 'container');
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
