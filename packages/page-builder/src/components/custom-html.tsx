import type { ComponentConfig } from '@puckeditor/core';

/** Props contract for the `CustomHtml` ("Custom Element") prototyping block. */
export interface CustomHtmlProps {
  label: string;
  html: string;
  css: string;
  js: string;
}

/**
 * Custom Element block for prototyping bespoke HTML, CSS, and JS designs
 * directly inside Puck before promoting recurring patterns into dedicated widgets.
 */
export const CustomHtml: ComponentConfig<CustomHtmlProps> = {
  label: 'Custom Element',
  fields: {
    label: { type: 'text', label: 'Block label (optional)' },
    html: { type: 'textarea', label: 'HTML markup' },
    css: { type: 'textarea', label: 'Scoped CSS' },
    js: { type: 'textarea', label: 'JavaScript (optional)' },
  },
  defaultProps: {
    label: 'Custom Element',
    html: '<div class="custom-card">\n  <h3>Custom Element</h3>\n  <p>Write custom HTML, CSS, and JS here.</p>\n</div>',
    css: '.custom-card { padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; }',
    js: '',
  },
  render: ({ id, label, html, css }) => {
    const hasContent = (html || '').trim() !== '' || (css || '').trim() !== '';
    return (
      <div id={id} className="bs-custom-html" data-bs-custom-label={label || 'Custom Element'}>
        {css && css.trim() !== '' ? <style>{css}</style> : null}
        {hasContent ? (
          <div dangerouslySetInnerHTML={{ __html: html || '' }} />
        ) : (
          <div className="bs-custom-html__placeholder">
            Custom Element: {label || 'Empty'}
          </div>
        )}
      </div>
    );
  },
};
