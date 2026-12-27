import { expect, test, type Page } from '@playwright/test';
import {
  holdSeats,
  openSeatMap,
  payWith,
  PHONE,
  SHORT_HOLD_PATH,
  SUCCEED,
} from './support/helpers';

const chooseFilter = (page: Page, id: string) => page.getByLabel('Show bookings').selectOption(id);

test('filters the bookings and keeps the filter after going back', async ({ browser }) => {
  // The theatre is used only by this customer in this section, so the names are clear.
  const { page } = await openSeatMap(browser, { path: SHORT_HOLD_PATH, viewport: PHONE });
  const booking = page.getByRole('link', { name: /1-1 and 1-2/ });
  const checkFilters = async (visible: string[]) => {
    await page.getByRole('link', { name: 'My bookings' }).click();
    await expect(page.getByLabel('Show bookings')).toHaveValue('all');
    for (const id of ['all', 'held', 'confirmed', 'cancelled']) {
      await chooseFilter(page, id);
      await expect(booking).toHaveCount(visible.includes(id) ? 1 : 0);
    }
  };

  await holdSeats(page, 'STALLS', ['1-1', '1-2']);
  await checkFilters(['all', 'held']);
  await chooseFilter(page, 'held');
  await expect(booking).toContainText(/Pay before \d\d:\d\d/);

  await booking.click();
  await payWith(page, SUCCEED);
  await expect(page.getByRole('heading', { name: 'Your booking is confirmed' })).toBeVisible();
  await checkFilters(['all', 'confirmed']);

  // Partly cancelled belongs to the cancelled bookings.
  await chooseFilter(page, 'confirmed');
  await booking.click();
  await page.getByRole('button', { name: 'Cancel ticket 1-1' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(page.getByText('1-1 cancelled')).toBeVisible();
  await checkFilters(['all', 'cancelled']);

  await expect(booking).toContainText('Partly cancelled');
  await booking.click();
  await expect(page.getByText('Valid ticket')).toHaveCount(1);
  await page.goBack();
  await expect(page).toHaveURL(/show=cancelled/);
  await expect(booking).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
});

test('cancels all tickets of a booking at once', async ({ browser }) => {
  const { page } = await openSeatMap(browser, { path: SHORT_HOLD_PATH });
  await holdSeats(page, 'STALLS', ['2-1', '2-2', '2-3']);
  await payWith(page, SUCCEED);
  await page.getByRole('link', { name: 'See my booking' }).click();

  // On a wide screen the page stands still and only the tickets scroll.
  await page.setViewportSize({ width: 1280, height: 600 });
  await expect(page.getByText('Valid ticket')).toHaveCount(3);
  const canScroll = (element: Element) => element.scrollHeight > element.clientHeight;
  expect(await page.locator('html').evaluate(canScroll)).toBe(false);
  expect(await page.getByRole('list', { name: 'Tickets' }).evaluate(canScroll)).toBe(true);

  await page.getByRole('button', { name: 'Cancel all tickets' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel 3 tickets' }).click();
  await expect(page.getByText('2-1, 2-2 and 2-3 cancelled')).toBeVisible();
  await expect(page.getByText('Valid ticket')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Cancel/ })).toHaveCount(0);
});
