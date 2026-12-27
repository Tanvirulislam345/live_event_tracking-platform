import { expect, test, type Page } from '@playwright/test';
import {
  holdSeats,
  openSeatMap,
  openSection,
  payWith,
  PHONE,
  seat,
  SHORT_HOLD_PATH,
  SUCCEED,
} from './support/helpers';

const SUCCEED_LATE = /^Succeed but send the webhook after/;
/** A test that waits for a 1-minute hold to end. */
const LONG_TEST_MS = 150_000;

async function readSecondsLeft(page: Page): Promise<number> {
  const [minutes, seconds] = (await page.getByRole('timer').innerText()).split(':').map(Number);
  return minutes! * 60 + seconds!;
}

test('books with a coupon, pays after a failure and cancels one seat', async ({ browser }) => {
  const { page } = await openSeatMap(browser);

  await openSection(page, 'SILVER');
  for (const label of ['K-1', 'K-2', 'K-3', 'K-4', 'K-5']) await seat(page, label).click();
  await page.getByRole('button', { name: 'Add a coupon code' }).click();
  await page.getByLabel('Coupon code').fill('stage15');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/^Discount used: /)).toBeVisible();
  const total = await page
    .getByText(/^[\d,]+ BDT$/)
    .last()
    .innerText();
  await page.getByRole('button', { name: 'Hold 5 seats' }).click();

  // The checkout shows every step of the price and the total that was promised on the map.
  const order = page.getByRole('region', { name: 'Your order' });
  for (const line of ['Seats', 'Subtotal', 'Service fee', 'VAT']) {
    await expect(order.getByText(line, { exact: true })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: `Pay ${total}` })).toBeVisible();

  await payWith(page, 'Fail');
  await expect(page.getByText('The payment did not go through')).toBeVisible();
  await payWith(page, SUCCEED);
  await expect(page.getByRole('heading', { name: 'Your booking is confirmed' })).toBeVisible();

  await page.getByRole('link', { name: 'See my booking' }).click();
  await expect(page.getByText('Valid ticket')).toHaveCount(5);

  const cancelButton = page.getByRole('button', { name: 'Cancel ticket K-5' });
  const dialog = page.getByRole('dialog', { name: 'Cancel K-5?' });
  await cancelButton.click();
  await expect(dialog.getByText('90% of the seat price')).toBeVisible();
  // Escape keeps the ticket.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(cancelButton).toBeFocused();
  await expect(page.getByText('Valid ticket')).toHaveCount(5);

  await cancelButton.click();
  await dialog.getByRole('button', { name: 'Cancel ticket' }).click();
  await expect(page.getByText('K-5 cancelled')).toBeVisible();
  await expect(page.getByText('Valid ticket')).toHaveCount(4);
  await expect(page.getByText('Partly cancelled')).toBeVisible();

  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByRole('link', { name: /K-1.*Partly cancelled/ })).toBeVisible();
});

test('counts down with the server time, also after a refresh', async ({ browser }) => {
  const { page } = await openSeatMap(browser);
  // The clock of this browser is one hour fast. A countdown that used it would already be over.
  await page.clock.install({ time: Date.now() + 60 * 60 * 1000 });
  await holdSeats(page, 'SILVER', ['J-1', 'J-2']);

  const before = await readSecondsLeft(page);
  expect(before).toBeGreaterThan(7 * 60);
  expect(before).toBeLessThanOrEqual(8 * 60);

  await page.waitForTimeout(2_000);
  await page.reload();
  const after = await readSecondsLeft(page);
  expect(after).toBeLessThan(before);
  expect(after).toBeGreaterThan(before - 30);
});

test('hides a booking from another customer and gives seats back', async ({ browser }) => {
  const anna = await openSeatMap(browser);
  const ben = await openSeatMap(browser, { email: 'customer2@example.com' });
  await holdSeats(anna.page, 'SILVER', ['J-14', 'J-15']);

  await ben.page.goto(new URL(anna.page.url()).pathname);
  await expect(ben.page.getByText('Booking not found')).toBeVisible();

  await anna.page.getByRole('button', { name: 'Give the seats back' }).click();
  await expect(anna.page.getByRole('heading', { name: 'You gave the seats back' })).toBeVisible();
  await anna.page.getByRole('link', { name: 'Choose seats again' }).click();
  await openSection(anna.page, 'SILVER');
  await expect(seat(anna.page, 'J-14', 'free')).toBeVisible();
});

test('explains the end of the hold and confirms a late payment', async ({ browser }) => {
  test.setTimeout(LONG_TEST_MS);
  const { page } = await openSeatMap(browser, { path: SHORT_HOLD_PATH });
  await holdSeats(page, 'BALCONY', ['AA-1', 'AA-2']);
  await payWith(page, SUCCEED_LATE);

  await expect(page.getByText('Waiting for the payment result')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your hold has ended' })).toBeVisible({
    timeout: 70_000,
  });
  await expect(page.getByRole('heading', { name: 'Your booking is confirmed' })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText(/came after your hold ended/)).toBeVisible();
});

test('promises a refund when the seats were sold before a late payment', async ({ browser }) => {
  test.setTimeout(LONG_TEST_MS);
  const anna = await openSeatMap(browser, { path: SHORT_HOLD_PATH });
  const ben = await openSeatMap(browser, {
    path: SHORT_HOLD_PATH,
    email: 'customer2@example.com',
  });
  await holdSeats(anna.page, 'BALCONY', ['BB-1', 'BB-2']);
  await payWith(anna.page, SUCCEED_LATE);

  await expect(seat(ben.page, 'BB-1', 'held')).toBeVisible();
  await expect(seat(ben.page, 'BB-1', 'free')).toBeVisible({ timeout: 70_000 });
  await holdSeats(ben.page, 'BALCONY', ['BB-1', 'BB-2']);

  await expect(
    anna.page.getByRole('heading', { name: 'Your payment will be refunded' }),
  ).toBeVisible({ timeout: 20_000 });
  await expect(anna.page.getByText(/taken by someone else: BB-1 and BB-2/)).toBeVisible();
});

test('fits a phone on every page after the seat map', async ({ browser }) => {
  const { page } = await openSeatMap(browser, { viewport: PHONE });
  const expectNoSidewaysScroll = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);

  await holdSeats(page, 'SILVER', ['L-1', 'L-2']);
  await expect(page.getByRole('timer')).toBeVisible();
  await expectNoSidewaysScroll();

  await payWith(page, SUCCEED);
  await page.getByRole('link', { name: 'See my booking' }).click();
  await expect(page.getByText('Valid ticket')).toHaveCount(2);
  await expectNoSidewaysScroll();

  await page.getByRole('link', { name: 'My bookings' }).click();
  await expect(page.getByRole('link', { name: /L-1 and L-2/ })).toBeVisible();
  await expectNoSidewaysScroll();
});
