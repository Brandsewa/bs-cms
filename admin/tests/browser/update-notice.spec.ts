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

test('owner sees the notice, reads plain-text details, and keeps it when the sidebar is collapsed', async ({ page }) => {
  await mock(page, ['owner'], true);
  await page.addInitScript(() => localStorage.setItem('bs_welcome_seen_usr_1', 'true'));
  await page.goto(`${ADMIN_URL}/`);

  const notice = page.getByTestId('update-notice');
  await expect(notice).toHaveText('Update available');
  await notice.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('You have version 1.3.0. Version 1.4.0 is available');
  await expect(dialog.getByRole('region', { name: 'Release notes' })).toHaveText('Added <img src=x> things');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(notice).toHaveText('');
  await expect(notice).toHaveAccessibleName('Update available: version 1.4.0');
});

test('no notice when the site is up to date', async ({ page }) => {
  await mock(page, ['owner'], false);
  const checked = page.waitForResponse('**/api/v1/system/updates');
  await page.goto(`${ADMIN_URL}/`);
  await checked;

  await expect(page.getByTestId('update-notice')).toHaveCount(0);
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
  await page.goto(`${ADMIN_URL}/`);

  await page.getByTestId('update-notice').click();
  await page.getByRole('button', { name: 'Update now' }).click();
  expect(calls).toEqual([]);
  await page.getByRole('button', { name: 'Install version 1.4.0' }).click();

  await expect(page.getByRole('dialog').getByRole('status')).toContainText('previous code was restored');
  expect(calls).toEqual(['apply {"version":"1.4.0"}', 'finalize {"token":"tok"}']);
});
