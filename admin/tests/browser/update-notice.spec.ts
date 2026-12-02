import { test, expect, type Page } from '@playwright/test';

const ADMIN_URL = 'http://127.0.0.1:4173/admin';

async function mock(page: Page, roles: string[], available: boolean) {
  await page.route('**/api/v1/auth/session', (route) =>
    route.fulfill({
      json: {
        status: 'authenticated',
        user: { id: 'usr_1', name: 'Anna', email: 'anna@example.com', roles, permissions: ['*'] },
        csrf_token: 'test_csrf_token',
      },
    })
  );
  await page.route('**/api/v1/system/updates**', (route) =>
    route.fulfill({
      json: {
        current_version: '1.3.0',
        update_available: available,
        check_failed: false,
        checked_at: null,
        latest: {
          version: available ? '1.4.0' : '1.3.0',
          name: 'BS CMS 1.4.0',
          notes: 'Added <img src=x> things',
          url: 'https://github.com/Brandsewa/bs-cms/releases/tag/v1.4.0',
          download_url: null,
          published_at: null,
        },
      },
    })
  );
}

async function mockHistory(page: Page) {
  const release = (version: string, notes: string) => ({
    version,
    name: `BS CMS ${version}`,
    notes,
    url: 'https://github.com/Brandsewa/bs-cms/releases',
    download_url: null,
    published_at: null,
  });
  await page.route('**/api/v1/system/updates/releases**', (route) =>
    route.fulfill({
      json: {
        current_version: '1.3.0',
        check_failed: false,
        releases: [release('1.4.0', '### Added\n- **Bold** <img src=x> things\n- Second'), release('1.3.0', '- Old change')],
      },
    })
  );
}

test('the Updates menu is badged and a release opens its notes in a side drawer', async ({ page }) => {
  await mock(page, ['owner'], true);
  await mockHistory(page);
  await page.addInitScript(() => localStorage.setItem('bs_welcome_seen_usr_1', 'true'));
  await page.goto(`${ADMIN_URL}/`);

  await expect(page.getByTestId('update-badge')).toHaveText('New');
  await expect(page.getByText('Update available')).toHaveCount(0);
  await page.getByRole('link', { name: /Updates/ }).click();
  await expect(page.getByRole('heading', { name: 'Version 1.4.0 is available' })).toBeVisible();

  await page.getByRole('button', { name: /Version 1\.3\.0.*Installed.*1 change/ }).click();
  const drawer = page.getByRole('dialog', { name: 'Version 1.3.0' });
  await expect(drawer.getByRole('listitem')).toHaveText('Old change');
  await page.keyboard.press('Escape');

  // Notes are text, not HTML.
  await page.getByRole('button', { name: /Version 1\.4\.0/ }).click();
  await expect(page.getByRole('dialog').getByRole('listitem').first()).toHaveText('Bold <img src=x> things');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.locator('[data-badge-dot]')).toBeVisible();
});

test('no badge when the site is up to date', async ({ page }) => {
  await mock(page, ['owner'], false);
  const checked = page.waitForResponse('**/api/v1/system/updates');
  await page.goto(`${ADMIN_URL}/`);
  await checked;

  await expect(page.getByTestId('update-badge')).toHaveCount(0);
});

test('owner confirms before installing and sees why an update was rolled back', async ({ page }) => {
  await mock(page, ['owner'], true);
  await page.addInitScript(() => localStorage.setItem('bs_welcome_seen_usr_1', 'true'));
  await page.route('**/api/v1/system/updates/install', (route) => route.fulfill({ json: { can_install: true, reason: null } }));
  const calls: string[] = [];
  await page.route('**/api/v1/system/updates/apply', (route) => {
    calls.push(`apply ${route.request().postData()}`);
    return route.fulfill({ json: { token: 'tok', version: '1.4.0' } });
  });
  await page.route('**/api/v1/system/updates/finalize', (route) => {
    calls.push(`finalize ${route.request().postData()}`);
    return route.fulfill({
      status: 409,
      json: { title: 'Update Failed', status: 409, detail: 'The update failed and the previous code was restored.' },
    });
  });
  await mockHistory(page);
  await page.goto(`${ADMIN_URL}/system/updates`);

  await page.getByRole('button', { name: 'Update now' }).click();
  expect(calls).toEqual([]);
  await page.getByRole('button', { name: 'Install version 1.4.0' }).click();

  await expect(page.getByRole('status').filter({ hasText: 'restored' })).toContainText('previous code was restored');
  expect(calls).toEqual(['apply {"version":"1.4.0"}', 'finalize {"token":"tok"}']);
});
