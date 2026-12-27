import { expect, test } from '@playwright/test';
import { EVENT_PATH, openPage, PHONE } from './support/helpers';

test('shows two events per row on a desktop and one on a phone', async ({ browser }) => {
  const { page } = await openPage(browser, { path: '/' });
  const concert = page.getByRole('link', { name: /Dhaka Winter Concert/ });
  const theatre = page.getByRole('link', { name: /Chattogram Theatre Night/ });
  await expect(concert).toBeVisible();

  // The cards move in when the page opens, so wait until they stand still.
  const isOneRow = async () =>
    (await concert.boundingBox())?.y === (await theatre.boundingBox())?.y;
  await expect.poll(isOneRow).toBe(true);

  await page.setViewportSize(PHONE);
  await expect.poll(isOneRow).toBe(false);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);

  await concert.click();
  await expect(page).toHaveURL(EVENT_PATH);
});
