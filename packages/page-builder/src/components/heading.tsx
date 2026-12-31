import type { ComponentConfig } from '@puckeditor/core';
import { BricksTextInspector } from './bricks-controls/text-inspector.js';
import { computeTextStyles, type TextSettings } from './text.js';
import { isSafeLinkUrl } from '../url.js';

export interface HeadingSettings extends TextSettings {
  separator?: 'none' | 'left' | 'right' | 'both';
  separatorColor?: string;
  separatorWidth?: string;
}

export interface HeadingProps {
  settings: HeadingSettings;
}

export const defaultHeadingSettings: HeadingSettings = {
  text: 'I am a heading',
  tag: 'h2',
  margin: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  padding: { top: '0', right: '0', bottom: '0', left: '0', unit: 'px' },
  fontWeight: '700',
  lineHeight: '',
  letterSpacing: '',
  textAlign: 'left',
  separator: 'none',
  separatorColor: '',
  separatorWidth: '48px',
};

const VALID_HEADING_TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'p', 'span']);

/**
 * Bricks-aligned Heading element (Content, Tag, Link, Separator, and Style controls).
 */
export const Heading: ComponentConfig<HeadingProps> = {
  label: 'Heading',
  fields: {
    settings: {
      type: 'custom',
      label: 'Heading Settings',
      render: ({ value, onChange }) => (
        <BricksTextInspector
          kind="heading"
          value={value || defaultHeadingSettings}
          onChange={(next) => onChange(next as HeadingSettings)}
        />
      ),
    },
    separator: {
      type: 'select',
      label: 'Separator',
      options: [
        { label: 'None', value: 'none' },
        { label: 'Right', value: 'right' },
        { label: 'Left', value: 'left' },
        { label: 'Both', value: 'both' },
      ],
    },
  } as ComponentConfig<HeadingProps>['fields'],
  defaultProps: {
    settings: defaultHeadingSettings,
  },
  render: ({ id, settings }) => {
    const s = settings || defaultHeadingSettings;
    const rawTag = s.tag || 'h2';
    const Tag = (VALID_HEADING_TAGS.has(rawTag) ? rawTag : 'h2') as 'h2';
    const style = computeTextStyles(s);
    const sep = s.separator && s.separator !== 'none' ? ` bs-heading--sep-${s.separator}` : '';
    const className = `bs-heading${sep}${s.customClass ? ` ${s.customClass}` : ''}`;
    const textContent = s.text ?? 'I am a heading';
    const safeLink = s.link && isSafeLinkUrl(s.link) ? s.link : '';

    return (
      <Tag id={id} className={className} style={style}>
        {safeLink ? (
          <a
            href={safeLink}
            target={s.linkTarget === '_blank' ? '_blank' : undefined}
            rel={s.linkTarget === '_blank' ? 'noopener noreferrer' : undefined}
          >
            {textContent}
          </a>
        ) : (
          textContent
        )}
      </Tag>
    );
  },
};
