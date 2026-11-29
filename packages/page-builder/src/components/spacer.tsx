import type { ComponentConfig } from '@puckeditor/core';

export interface SpacerProps {
  height: string;
  customClass?: string;
}

/**
 * Minimalist Spacer element for vertical breathing room between blocks.
 */
export const Spacer: ComponentConfig<SpacerProps> = {
  label: 'Spacer',
  fields: {
    height: { type: 'text', label: 'Height', placeholder: '40px' },
    customClass: { type: 'text', label: 'Custom CSS class' },
  },
  defaultProps: {
    height: '40px',
    customClass: '',
  },
  render: ({ id, height = '40px', customClass }) => {
    const className = ['bs-spacer', customClass?.trim()].filter(Boolean).join(' ');
    return (
      <div
        id={id}
        className={className}
        style={{ height: height?.trim() || '40px' }}
        aria-hidden="true"
      />
    );
  },
};
