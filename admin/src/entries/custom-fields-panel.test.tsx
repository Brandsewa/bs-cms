import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { CustomFieldsPanel } from './entry-panels';

describe('CustomFieldsPanel schema-driven controls', () => {
  it('renders dedicated controls for boolean, enum, multi_enum, date, time, color, media, faq, and number fields', async () => {
    const onChange = vi.fn();
    const { container, root } = await renderUi(
      <CustomFieldsPanel
        fields={[
          { handle: 'has_pool', label: 'Pool', type: 'boolean' },
          {
            handle: 'tier',
            label: 'Tier',
            type: 'enum',
            config: { options: ['Budget', 'Luxury'] },
          },
          {
            handle: 'amenities',
            label: 'Amenities',
            type: 'multi_enum',
            config: { options: ['WiFi', 'Spa'] },
          },
          { handle: 'opened_on', label: 'Opened On', type: 'date' },
          { handle: 'check_in', label: 'Check In', type: 'time' },
          { handle: 'accent', label: 'Accent Color', type: 'color' },
          { handle: 'gallery', label: 'Gallery', type: 'media', config: { multiple: true } },
          { handle: 'faqs', label: 'FAQs', type: 'faq' },
          {
            handle: 'price',
            label: 'Price',
            type: 'number',
            config: { precision: 2 },
            helpText: 'Nightly rate in USD',
          },
        ]}
        values={{
          has_pool: true,
          tier: 'Luxury',
          amenities: ['WiFi'],
          opened_on: '2026-05-01',
          check_in: '14:00',
          accent: '#1e3d2b',
          gallery: ['01MEDIA0000000000000000001'],
          faqs: [{ question: 'Parking?', answer: 'Free on site.' }],
          price: 199.5,
        }}
        onChange={onChange}
      />
    );

    expect(container.querySelector('[data-testid="custom-fields-panel"]')).not.toBeNull();
    // No native select or native date/time inputs
    expect(container.querySelector('select')).toBeNull();
    expect(container.querySelector('input[type="date"]')).toBeNull();
    expect(container.querySelector('input[type="time"]')).toBeNull();

    expect(container.textContent).toContain('Yes');
    expect(container.textContent).toContain('Luxury');
    expect(container.textContent).toContain('WiFi');
    expect(container.textContent).toContain('2026-05-01');
    expect(container.textContent).toContain('01MEDIA0000000000000000001');
    expect(container.textContent).toContain('Nightly rate in USD');
    expect(container.textContent).toContain('Add FAQ Item');

    await act(async () => {
      root.unmount();
    });
  });
});

async function renderUi(ui: ReactElement) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(ui);
  });
  return { container, root };
}
