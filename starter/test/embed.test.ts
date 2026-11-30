import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { JSDOM } from 'jsdom';

describe('embed.js classic script loader', () => {
  const embedJsPath = path.resolve(__dirname, '../public/embed.js');
  const embedJsCode = fs.readFileSync(embedJsPath, 'utf8');

  it('contains zero ES module export statements', () => {
    expect(embedJsCode).not.toMatch(/\bexport\s+/);
    expect(embedJsCode).not.toMatch(/\bexport\s*\{/);
  });

  describe('Classic script browser execution via JSDOM', () => {
    let dom: JSDOM;
    let window: any;
    let document: Document;

    beforeEach(() => {
      dom = new JSDOM(
        `<!DOCTYPE html>
        <html>
          <head>
            <script>${embedJsCode}</script>
          </head>
          <body>
            <div id="valid-embed" class="embed-placeholder" data-embed-src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ">
              <button type="button" class="embed-load-button">Load interactive embed</button>
            </div>
            <div id="tampered-embed" class="embed-placeholder" data-embed-src="https://evil.example.com/malicious-iframe">
              <button type="button" class="embed-load-button">Load untrusted embed</button>
            </div>
            <div id="xss-embed" class="embed-placeholder" data-embed-src="javascript:alert(1)">
              <button type="button" class="embed-load-button">Load XSS embed</button>
            </div>
          </body>
        </html>`,
        {
          runScripts: 'dangerously',
          url: 'https://bskickstarter.com/',
        }
      );
      window = dom.window;
      document = window.document;
    });

    it('attaches window.BSEmbed without throwing SyntaxError', () => {
      expect(window.BSEmbed).toBeDefined();
      expect(typeof window.BSEmbed.handleEmbedActivation).toBe('function');
      expect(typeof window.BSEmbed.isAllowedEmbedOrigin).toBe('function');
    });

    it('creates an iframe when clicking a valid allow-listed embed', () => {
      const validContainer = document.getElementById('valid-embed')!;
      const button = validContainer.querySelector<HTMLButtonElement>('.embed-load-button')!;

      button.click();

      const iframe = validContainer.querySelector('iframe');
      expect(iframe).not.toBeNull();
      expect(iframe?.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
      expect(iframe?.getAttribute('allowfullscreen')).toBe('true');
      expect(validContainer.querySelector('.embed-load-button')).toBeNull();
    });

    it('does nothing when clicking a tampered or unapproved embed', () => {
      const tamperedContainer = document.getElementById('tampered-embed')!;
      const button = tamperedContainer.querySelector<HTMLButtonElement>('.embed-load-button')!;

      button.click();

      const iframe = tamperedContainer.querySelector('iframe');
      expect(iframe).toBeNull();
      expect(tamperedContainer.querySelector('.embed-load-button')).not.toBeNull();
    });

    it('does nothing and blocks javascript: embed schemes', () => {
      const xssContainer = document.getElementById('xss-embed')!;
      const button = xssContainer.querySelector<HTMLButtonElement>('.embed-load-button')!;

      button.click();

      const iframe = xssContainer.querySelector('iframe');
      expect(iframe).toBeNull();
      expect(xssContainer.querySelector('.embed-load-button')).not.toBeNull();
    });

    it('hydrates [data-bs-tabs] with click, keyboard navigation, and beforematch', () => {
      const container = document.createElement('div');
      container.innerHTML = `
        <div id="t1" class="bs-tabs bs-tabs--horizontal" data-bs-tabs="t1">
          <div class="bs-tabs__list" role="tablist" aria-orientation="horizontal">
            <button id="t1-tab-0" type="button" role="tab" aria-selected="true" tabindex="0" class="bs-tabs__tab is-active">Tab 1</button>
            <button id="t1-tab-1" type="button" role="tab" aria-selected="false" tabindex="-1" class="bs-tabs__tab">Tab 2</button>
          </div>
          <div class="bs-tabs__panels">
            <div id="t1-panel-0" role="tabpanel" tabindex="0" class="bs-tabs__panel is-active"><div class="bs-tabs__panel-inner">Body 1</div></div>
            <div id="t1-panel-1" role="tabpanel" hidden="until-found" class="bs-tabs__panel"><div class="bs-tabs__panel-inner">Body 2</div></div>
          </div>
        </div>
      `;
      document.body.appendChild(container);
      window.BSEmbed.initTabs(document);

      const tab0 = document.getElementById('t1-tab-0') as HTMLButtonElement;
      const tab1 = document.getElementById('t1-tab-1') as HTMLButtonElement;
      const panel0 = document.getElementById('t1-panel-0') as HTMLElement;
      const panel1 = document.getElementById('t1-panel-1') as HTMLElement;

      tab1.click();
      expect(tab1.getAttribute('aria-selected')).toBe('true');
      expect(tab0.getAttribute('aria-selected')).toBe('false');
      expect(panel1.hasAttribute('hidden')).toBe(false);
      expect(panel0.getAttribute('hidden')).toBe('until-found');

      tab1.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
      expect(tab0.getAttribute('aria-selected')).toBe('true');
      expect(panel0.hasAttribute('hidden')).toBe(false);

      panel1.dispatchEvent(new window.Event('beforematch', { bubbles: true }));
      expect(tab1.getAttribute('aria-selected')).toBe('true');
      expect(panel1.hasAttribute('hidden')).toBe(false);
    });
  });
});
