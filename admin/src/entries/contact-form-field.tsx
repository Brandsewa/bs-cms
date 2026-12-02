import { useEffect, useState } from 'react';
import { FieldLabel } from '@puckeditor/core';
import type { Field } from '@puckeditor/core';
import { BrxSelect } from '@bs/page-builder';
import { apiClient } from '../lib/api';

/**
 * Contact Form block: pick an existing form instead of typing its handle, and tell the author
 * when visitors would see nothing (plugin not installed, form missing or unpublished).
 * Review P1-4 follow-up.
 */

export interface FormSummary {
  handle: string;
  title: string;
  status: string;
}

export type FormsState = { state: 'loading' } | { state: 'no-plugin' } | { state: 'error' } | { state: 'ready'; forms: FormSummary[] };

export function formWarning(forms: FormsState, handle: string): string | null {
  if (forms.state === 'no-plugin') {
    return "The Contact Form plugin isn't installed, so visitors won't see this block. Install it from the Marketplace.";
  }
  if (forms.state !== 'ready') return null;
  const match = forms.forms.find((f) => f.handle === handle);
  if (!match) return `There is no form "${handle}", so visitors won't see this block.`;
  if (match.status !== 'published') return `"${match.title}" isn't published, so visitors won't see this block.`;
  return null;
}

function ContactFormPicker({ value, onChange, readOnly }: { value?: string; onChange: (v: string) => void; readOnly?: boolean }) {
  const [forms, setForms] = useState<FormsState>({ state: 'loading' });
  const handle = value || 'contact-us';

  useEffect(() => {
    let live = true;
    apiClient
      .request<{ data: FormSummary[] }>('GET', '/plugins/contact-form/forms')
      .then((res) => {
        if (!live) return;
        if (res.ok && Array.isArray(res.data?.data)) setForms({ state: 'ready', forms: res.data.data });
        else setForms({ state: !res.ok && res.status === 404 ? 'no-plugin' : 'error' });
      })
      .catch(() => live && setForms({ state: 'error' }));
    return () => {
      live = false;
    };
  }, []);

  const warning = formWarning(forms, handle);
  const options = forms.state === 'ready' ? forms.forms.map((f) => ({ label: f.title, value: f.handle })) : [];
  if (!options.some((o) => o.value === handle)) options.unshift({ label: handle, value: handle });

  return (
    <FieldLabel el="div" label="Form" readOnly={readOnly}>
      <BrxSelect value={handle} options={options} disabled={readOnly} ariaLabel="Form" onChange={onChange} />
      {warning ? (
        <p className="brx-contrast-warning" role="status">
          {warning}
        </p>
      ) : null}
    </FieldLabel>
  );
}

export const contactFormField: Field<string> = {
  type: 'custom',
  label: 'Form',
  render: ({ value, onChange, readOnly }) => <ContactFormPicker value={value} onChange={onChange} readOnly={readOnly} />,
};
