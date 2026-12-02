import { describe, expect, it } from 'vitest';
import { formWarning } from './contact-form-field';

const ready = {
  state: 'ready' as const,
  forms: [
    { handle: 'contact-us', title: 'Contact us', status: 'published' },
    { handle: 'old', title: 'Old form', status: 'draft' },
  ],
};

describe('contact form picker warnings', () => {
  it('warns whenever visitors would see nothing', () => {
    expect(formWarning({ state: 'no-plugin' }, 'contact-us')).toMatch(/isn't installed/);
    expect(formWarning(ready, 'missing')).toMatch(/no form "missing"/);
    expect(formWarning(ready, 'old')).toMatch(/isn't published/);
  });

  it('is quiet for a published form, while loading, or on an unrelated error', () => {
    expect(formWarning(ready, 'contact-us')).toBeNull();
    expect(formWarning({ state: 'loading' }, 'x')).toBeNull();
    expect(formWarning({ state: 'error' }, 'x')).toBeNull();
  });
});
