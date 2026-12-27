import { expect, test } from '@playwright/test';
import {
  accountButton,
  EVENT_PATH,
  holdSeats,
  openSeatMap,
  openSection,
  PHONE,
  seat,
} from './support/helpers';

test('names a selected seat that somebody else took and keeps the rest', async ({ browser }) => {
  const anna = await openSeatMap(browser);
  const ben = await openSeatMap(browser, { email: 'customer2@example.com' });

  await openSection(ben.page, 'GOLD');
  await seat(ben.page, 'C-2').click();
  await seat(ben.page, 'C-3').click();
  await holdSeats(anna.page, 'GOLD', ['C-1', 'C-2']);

  await expect(ben.page.getByText('C-2 just taken by someone else')).toBeVisible();
  await expect(ben.page.getByText('You still have C-3.')).toBeVisible();
  await expect(seat(ben.page, 'C-3', 'selected')).toBeVisible();
});

test('shows the broken rule of the server and marks the seat', async ({ browser }) => {
  const { page } = await openSeatMap(browser);

  await openSection(page, 'GOLD');
  await seat(page, 'D-2').click();
  await page.getByRole('button', { name: 'Hold 1 seat' }).click();

  await expect(page.getByText(/leaves D-1 alone/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^D-1,.*see the message/ })).toBeVisible();
  await expect(seat(page, 'D-2', 'selected')).toBeVisible();
});

test('holds the seats once when the answer of the server is lost', async ({ browser }) => {
  const { page } = await openSeatMap(browser);
  let requests = 0;
  // The first request reaches the server, but its answer never reaches the browser.
  await page.route('**/holds', async (route) => {
    requests++;
    if (requests > 1) return route.continue();
    await route.fetch();
    await route.abort();
  });

  await openSection(page, 'GOLD');
  await seat(page, 'E-1').click();
  await seat(page, 'E-2').click();
  await page.getByRole('button', { name: 'Hold 2 seats' }).click();
  await expect(page.getByText(/not confirmed yet/)).toBeVisible();
  await expect(seat(page, 'E-1', 'selected')).toBeVisible();

  await page.getByRole('button', { name: 'Hold 2 seats' }).click();
  await page.waitForURL(/\/checkout\//);
  await expect(page.getByRole('list', { name: 'Seats', exact: true })).toHaveText(
    'E-1 GOLDE-2 GOLD',
  );
});

test('shows one section at a time and keeps the seats chosen in another one', async ({
  browser,
}) => {
  const { page } = await openSeatMap(browser);

  await seat(page, 'A-1').click();
  await openSection(page, 'SILVER');
  await expect(seat(page, 'A-1')).toBeHidden();
  await seat(page, 'M-1').click();

  await expect(page.getByRole('button', { name: /^VIP.*1 chosen/ })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Chosen seats' })).toHaveText('A-1M-1');
  await openSection(page, 'VIP');
  await expect(seat(page, 'A-1', 'selected')).toBeVisible();
});

test('works with the keyboard only', async ({ browser }) => {
  const { page } = await openSeatMap(browser);

  await expect(page.getByRole('button', { name: 'Hold seats' })).toBeVisible();
  await accountButton(page).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /^GOLD/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(seat(page, 'C-1')).toBeFocused();

  // Down from C to F, the last row of the section. One more press stays there.
  for (let row = 0; row < 4; row++) await page.keyboard.press('ArrowDown');
  await expect(seat(page, 'F-1')).toBeFocused();
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(seat(page, 'F-2', 'selected')).toBeFocused();

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Remove F-1' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Add a coupon code' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Hold 2 seats' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('list', { name: 'Seats', exact: true })).toHaveText(
    'F-1 GOLDF-2 GOLD',
  );
});

test('fits a phone that is 360 px wide', async ({ browser }) => {
  const { page } = await openSeatMap(browser, { viewport: PHONE });

  await openSection(page, 'SILVER');
  await expect(seat(page, 'A-1')).toBeHidden();
  await seat(page, 'H-15').click();
  await seat(page, 'H-14').click();
  await expect(page.getByText(/^[\d,]+ BDT$/).last()).toBeVisible();

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width);
  const box = await seat(page, 'H-15').boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
});

test('lets an organizer watch the map without booking', async ({ browser }) => {
  const { page } = await openSeatMap(browser, { email: 'organizer@example.com' });

  await openSection(page, 'SILVER');
  await seat(page, 'M-1').click();
  await expect(seat(page, 'M-1', 'free')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Your selection' })).toBeHidden();

  await expect(page.getByRole('link', { name: 'My bookings' })).toBeHidden();
  await page.goto('/bookings');
  await expect(page.getByText('You cannot open this page')).toBeVisible();
});

test('leads to the sign-in page when the session has ended', async ({ browser }) => {
  const { page, context } = await openSeatMap(browser);
  await expect(page.getByRole('button', { name: 'Hold seats' })).toBeVisible();

  await context.clearCookies();
  // The server closes the connection of an ended session. A lost network looks the same here.
  await context.setOffline(true);
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/login\?next=/, { timeout: 10_000 });
});

test('explains an unknown event and a wrong password', async ({ browser }) => {
  const { page } = await openSeatMap(browser);

  await page.goto('/events/unknown');
  await expect(page.getByText('Event not found')).toBeVisible();

  await accountButton(page).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByLabel('Email').fill('customer@example.com');
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Wrong email or password')).toBeVisible();

  // Signed out means that the map is closed again.
  await page.goto(EVENT_PATH);
  await expect(page).toHaveURL(/\/login\?next=/);
});

test('shows an error and loads after a retry', async ({ browser }) => {
  const { page } = await openSeatMap(browser);

  await page.route('**/seat-map', (route) => route.fulfill({ status: 500, json: {} }));
  await page.reload();
  await expect(page.getByText('This did not load')).toBeVisible({ timeout: 15_000 });
  await page.unroute('**/seat-map');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(seat(page, 'A-1')).toBeVisible();
});
