import { describe, it, expect, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import * as fs from 'node:fs';
import * as path from 'node:path';

const embedSource = fs.readFileSync(path.resolve(__dirname, '../public/embed.js'), 'utf8');

describe('embed.js CollectionLoop faceted filter hydration', () => {
  it('hydrates controls, fetches filtered entries, and renders safe cards', async () => {
    const dom = new JSDOM(
      `<!DOCTYPE html><body>
        <section
          data-bs-collection="hotels"
          data-bs-limit="6"
          data-bs-sort="-published_at"
          data-bs-filters="city,has_pool"
          data-bs-fields="city,price"
          data-bs-search="1"
          data-bs-empty="None found"
        >
          <div data-bs-loop-controls=""></div>
          <div data-bs-loop-grid="">
            <div class="bs-collection-loop__placeholder">Loading...</div>
          </div>
        </section>
      </body>`,
      { runScripts: 'dangerously', url: 'https://example.com/' }
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          {
            slug: 'alpine-lodge',
            title: 'Alpine Lodge',
            summary: 'Mountain retreat',
            data: { city: 'Manali', price: 140 },
          },
        ],
      }),
    });

    const win = dom.window as unknown as {
      fetch: typeof fetch;
      eval: (code: string) => void;
      document: Document;
      BSEmbed: { initCollectionLoops: (root?: Document) => void };
    };
    win.fetch = fetchMock as unknown as typeof fetch;
    win.eval(embedSource);
    win.BSEmbed.initCollectionLoops(win.document);

    await new Promise((r) => setTimeout(r, 30));

    const controls = win.document.querySelector('[data-bs-loop-controls]');
    expect(controls?.querySelectorAll('input').length).toBe(3);

    const grid = win.document.querySelector('[data-bs-loop-grid]');
    expect(grid?.textContent).toContain('Alpine Lodge');
    expect(grid?.textContent).toContain('Manali');
    expect(grid?.querySelector('a')?.getAttribute('href')).toBe('/hotels/alpine-lodge/');

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/api/v1/public/collections/hotels/entries?')
    );
  });
});
