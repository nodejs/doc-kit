import { expect, test } from '@playwright/test';

const REMOTE_CONFIG_URL = 'https://nodejs.org/site.json';

test.beforeEach(({ page }) =>
  page.route(REMOTE_CONFIG_URL, route =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ websiteBanners: { index: { text: 'Hello' } } }),
    })
  )
);

test('works where the browser blocks storage', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError');
      },
    })
  );

  await page.goto('/assert.html');

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

  const banner = page.getByRole('region', { name: 'Announcement' });
  await banner.getByRole('button', { name: 'Close banner' }).click();
  await expect(banner).not.toBeAttached();
});

test('never shows the system theme to a reader who chose the other', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'light');

    window.__themes = [];
    new MutationObserver(() =>
      window.__themes.push(document.documentElement.dataset.theme)
    ).observe(document, { attributeFilter: ['data-theme'], subtree: true });
  });

  await page.goto('/assert.html');
  // The banner hydrates when idle, as the theme toggle does
  await expect(
    page.getByRole('region', { name: 'Announcement' })
  ).toBeVisible();

  expect(await page.evaluate(() => window.__themes)).not.toContain('dark');
});
