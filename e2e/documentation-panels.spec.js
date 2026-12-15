import { expect, test } from '@playwright/test';

test('readers can hide and restore each documentation panel', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/assert.html');

  const navigation = page.getByRole('checkbox', {
    name: 'Navigation',
    exact: true,
  });
  const details = page.getByRole('checkbox', { name: 'Page details' });
  const panels = page.locator('aside');
  const width = () => page.getByRole('main').evaluate(el => el.clientWidth);

  await expect(navigation).toBeChecked();
  await expect(details).toBeChecked();
  const initial = await width();

  await navigation.press('Space');
  await expect(panels.first()).toBeHidden();
  await expect(panels.last()).toBeVisible();
  const expanded = await width();
  expect(expanded).toBeGreaterThan(initial);

  await details.uncheck();
  await expect(panels.last()).toBeHidden();
  expect(await width()).toBeGreaterThan(expanded);

  await navigation.check();
  await expect(panels.first()).toBeVisible();
  await expect(panels.last()).toBeHidden();
  await details.check();
  expect(await width()).toBe(initial);
});

test('collapsed panels return when they move into the page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/assert.html');

  const navigation = page.getByRole('checkbox', {
    name: 'Navigation',
    exact: true,
  });
  const details = page.getByRole('checkbox', { name: 'Page details' });
  await navigation.uncheck();
  await details.uncheck();

  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(navigation).toBeVisible();
  await expect(details).toBeHidden();
  await expect(page.locator('aside').last()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(navigation).toBeHidden();
  await expect(page.locator('aside').first()).toBeVisible();
});
