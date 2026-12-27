import { expect, test } from '@playwright/test';
import { holdSeats, openSeatMap, openSection, seat } from './support/helpers';

test('TC-21 updates the other browser within 1 second and catches up after 30 seconds offline', async ({
  browser,
}) => {
  const anna = await openSeatMap(browser);
  const ben = await openSeatMap(browser, { email: 'customer2@example.com' });
  await openSection(ben.page, 'SILVER');
  let pageLoads = 0;
  ben.page.on('load', () => pageLoads++);

  await holdSeats(anna.page, 'SILVER', ['G-1', 'G-2']);
  await expect(seat(ben.page, 'G-1', 'held')).toBeVisible({ timeout: 1_000 });

  await ben.context.setOffline(true);
  await expect(ben.page.getByText('Reconnecting…')).toBeVisible();
  await anna.page.goBack();
  await holdSeats(anna.page, 'SILVER', ['G-3', 'G-4']);
  await anna.page.goBack();
  await holdSeats(anna.page, 'SILVER', ['G-5', 'G-6']);
  await ben.page.waitForTimeout(30_000);
  await expect(seat(ben.page, 'G-3', 'free')).toBeVisible();

  await ben.context.setOffline(false);
  await expect(seat(ben.page, 'G-3', 'held')).toBeVisible({ timeout: 10_000 });
  await expect(seat(ben.page, 'G-6', 'held')).toBeVisible();
  await expect(ben.page.getByText('Reconnecting…')).toBeHidden();

  // Live again, not only loaded once.
  await anna.page.goBack();
  await holdSeats(anna.page, 'SILVER', ['G-7', 'G-8']);
  await expect(seat(ben.page, 'G-7', 'held')).toBeVisible({ timeout: 1_000 });
  expect(pageLoads).toBe(0);
});
