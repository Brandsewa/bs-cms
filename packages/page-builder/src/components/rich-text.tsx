import type { ComponentConfig } from '@puckeditor/core';
import { BricksTextInspector } from './bricks-controls/text-inspector.js';
import { computeTextStyles, type TextSettings } from './text.js';
import { sanitizeRichTextHtml } from '../sanitize.js';

export interface RichTextProps {
  settings: TextSettings;
}

export const defaultRichTextSettings: TextSettings = {
  text: '<p>Here goes your rich text. Use paragraphs, lists, bold, and links.</p>',
  tag: 'div',
  margin: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  padding: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  fontWeight: '400',
  lineHeight: '',
  letterSpacing: '',
  textAlign: 'left',
};

/**
 * Bricks-aligned Rich Text element supporting formatted HTML/paragraphs/lists,
 * words limit trimming, and full Typography/Spacing/Border style controls.
 */
export const RichText: ComponentConfig<RichTextProps> = {
  label: 'Rich Text',
  fields: {
    settings: {
      type: 'custom',
      label: 'Rich Text Settings',
      render: ({ value, onChange }) => (
        <BricksTextInspector
          value={value || defaultRichTextSettings}
          onChange={onChange}
        />
      ),
    },
  },
  defaultProps: {
    settings: defaultRichTextSettings,
  },
  render: ({ id, settings }) => {
    const s = settings || defaultRichTextSettings;
    const style = computeTextStyles(s);
    const className = `bs-rich-text${s.customClass ? ` ${s.customClass}` : ''}`;
    const safeHtml = sanitizeRichTextHtml(s.text ?? '');

    return (
      <div
        id={id}
        className={className}
        style={style}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  },
};
