import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// The singleton GET returns a flat entry: system columns alongside the branding fields.
const brandingEntry = {
  id: '01M8S5S2MRVD958BEQSBSQ6MPZ',
  slug: 'branding',
  title: 'Branding',
  status: 'draft',
  locale: 'en',
  created_at: '2026-12-01 16:07:35.000',
  updated_at: '2026-12-01 16:07:35.000',
  version: 3,
  color_primary: '#112233',
};

const request = vi.fn(async (method: string, path: string, _opts?: unknown) => {
  if (method === 'GET' && path === '/singletons/branding') return { ok: true, status: 200, data: brandingEntry };
  if (method === 'GET' && path === '/media') return { ok: true, status: 200, data: { data: [] } };
  return { ok: true, status: 200, data: {} };
});

vi.mock('../lib/api', () => ({
  apiClient: { request: (...args: [string, string, unknown?]) => request(...args) },
}));

const { BrandingView, BRANDING_KEYS } = await import('./branding-view');

beforeEach(() => request.mockClear());

describe('BrandingView', () => {
  // Regression: ColorField was declared inside BrandingView's render, so each keystroke
  // remounted the input and focus was lost after the first character.
  it('keeps focus and accepts a full hex value typed character by character', async () => {
    const user = userEvent.setup();
    render(<BrandingView />);

    await user.click(await screen.findByRole('tab', { name: /colou?rs/i }));
    const input = (await screen.findByLabelText('Primary')) as HTMLInputElement;
    await waitFor(() => expect(input.value).toBe('#112233'));

    await user.clear(input);
    await user.type(input, '#abcdef');

    const after = screen.getByLabelText('Primary') as HTMLInputElement;
    expect(after.value).toBe('#abcdef');
    expect(document.activeElement).toBe(after);
  });

  // Regression: system columns from the GET were echoed back on save and rejected
  // by the API as "Unknown field 'created_at'".
  it('saves only branding fields, never entry system columns', async () => {
    const user = userEvent.setup();
    render(<BrandingView />);

    await user.click(await screen.findByRole('tab', { name: /colou?rs/i }));
    await waitFor(() => expect((screen.getByLabelText('Primary') as HTMLInputElement).value).toBe('#112233'));
    await user.click(screen.getByRole('button', { name: /save branding/i }));

    const put = await waitFor(() => {
      const call = request.mock.calls.find(([m, p]) => m === 'PUT' && p === '/singletons/branding');
      expect(call).toBeDefined();
      return call!;
    });
    const opts = put[2] as { body: Record<string, unknown>; headers?: Record<string, string> };
    expect(opts.body).toEqual({ color_primary: '#112233' });
    expect(opts.headers).toEqual({ 'If-Match': '"3"' });
  });

  it('only edits keys defined in the built-in branding schema', () => {
    const schemaPath = resolve(__dirname, '../../../core/resources/schema/branding.json');
    const schema = JSON.parse(readFileSync(schemaPath, 'utf8')) as { fields: Record<string, unknown> };
    const missing = [...BRANDING_KEYS].filter((k) => !(k in schema.fields));
    expect(missing).toEqual([]);
  });
});
