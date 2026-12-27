import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  EVENT_PATH,
  holdSeats,
  openPage,
  openSeatMap,
  payWith,
  PHONE,
  SUCCEED,
} from './support/helpers';

const API_URL = 'http://localhost:4200';
const DASHBOARD_PATH = `${EVENT_PATH}/dashboard`;

/** The event of these tests is 30 days away, so 90 days include the sales of today. */
async function openDashboard(browser: Browser, viewport?: typeof PHONE) {
  const { page } = await openPage(browser, {
    email: 'organizer@example.com',
    path: DASHBOARD_PATH,
    viewport,
  });
  await page.getByRole('button', { name: '90 days' }).click();
  await expect(page.getByRole('button', { name: '90 days', pressed: true })).toBeVisible();
  return page;
}

const openBookings = (page: Page) => page.getByRole('button', { name: 'Paid bookings' }).click();

function getBookingRows(page: Page) {
  return page.getByRole('list', { name: 'Bookings' }).locator(':scope > li');
}

test('shows a sale in every report and finds it again', async ({ browser }) => {
  const { page: customer } = await openSeatMap(browser, { email: 'customer2@example.com' });
  await holdSeats(customer, 'VIP', ['B-1', 'B-2']);
  await payWith(customer, SUCCEED);
  await expect(customer.getByText('Your booking is confirmed')).toBeVisible();

  const page = await openDashboard(browser);
  await expect(page.getByRole('region', { name: 'Seats sold by section' })).toContainText(
    /VIP.*[1-9]\d* of 20 seats/,
  );
  await page.getByText('Show as a table').click();
  await expect(page.getByRole('row').nth(1)).toContainText(/[\d,]+ BDT/);

  await openBookings(page);
  await page.getByLabel('Email').fill('CUSTOMER2@');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(getBookingRows(page).filter({ hasText: 'B-1' })).toContainText('Confirmed');
  // Only in the bookings: another test may put this customer into the list of payment problems.
  await expect(getBookingRows(page).filter({ hasText: 'customer@example.com' })).toHaveCount(0);

  await page.getByLabel('Status').selectOption('Cancelled');
  await expect(page.getByText('No booking fits these days and this search.')).toBeVisible();
});

test('says why a payment did not confirm its booking', async ({ browser }) => {
  const { page: customer } = await openSeatMap(browser);
  await holdSeats(customer, 'VIP', ['B-5', 'B-6']);
  const holdId = customer.url().split('/').at(-1);

  await customer.getByRole('button', { name: /^Pay [\d,]+ BDT$/ }).click();
  const succeed = customer.getByRole('button', { name: SUCCEED });
  await expect(succeed).toBeVisible();
  // The seats go back while the pay page is still open, for example in a second tab.
  expect((await customer.request.delete(`${API_URL}/holds/${holdId}`)).ok()).toBe(true);
  await succeed.click();

  const page = await openDashboard(browser);
  const problems = page.getByRole('region', { name: 'Payments that need a check' });
  await expect(problems).toContainText('The seats were given back before the payment came.');
  await expect(problems).toContainText('Refund due');

  // On a desktop it stands beside the chart and above the sections.
  const getBox = async (name: string) =>
    (await page.getByRole('region', { name }).boundingBox()) ?? { x: 0, y: 0 };
  const chart = await getBox('Revenue by day');
  const check = await getBox('Payments that need a check');
  const sections = await getBox('Seats sold by section');
  expect(check.x).toBeGreaterThan(chart.x);
  expect(check.x).toBe(sections.x);
  expect(check.y).toBeLessThan(sections.y);
});

test('goes through the pages and starts again after a new search', async ({ browser }) => {
  // Two small pages instead of 21 real bookings. The API tests cover the real cursor.
  const createPage = (email: string, nextCursor: string | null) => ({
    bookings: [
      {
        id: email,
        paidAt: new Date().toISOString(),
        status: 'PAID',
        customerEmail: email,
        payablePoisha: 100_000,
        seats: ['A-1'],
        refundPoisha: 0,
      },
    ],
    nextCursor,
  });
  const page = await openDashboard(browser);
  await page.route('**/reports/bookings?*', (route) => {
    const isSecond = new URL(route.request().url()).searchParams.get('cursor') === 'after-first';
    return route.fulfill({
      headers: {
        'Access-Control-Allow-Origin': new URL(page.url()).origin,
        'Access-Control-Allow-Credentials': 'true',
      },
      json: isSecond
        ? createPage('second@example.com', null)
        : createPage('first@example.com', 'after-first'),
    });
  });
  await openBookings(page);
  // The tab is part of the address, so it is still open afterwards.
  await page.reload();

  const pages = page.getByRole('navigation', { name: 'Pages of bookings' });
  await expect(getBookingRows(page)).toContainText('first@example.com');
  await expect(pages.getByRole('button', { name: 'Previous' })).toBeDisabled();

  await pages.getByRole('button', { name: 'Next' }).click();
  await expect(getBookingRows(page)).toContainText('second@example.com');
  await expect(pages).toContainText('Page 2');
  await expect(pages.getByRole('button', { name: 'Next' })).toBeDisabled();

  await page.getByRole('button', { name: 'Search' }).click();
  await expect(pages).toContainText('Page 1');
  await expect(getBookingRows(page)).toContainText('first@example.com');
});

test('refuses days in the wrong order and keeps the numbers', async ({ browser }) => {
  const page = await openDashboard(browser);

  await page.getByLabel('From').fill('2026-12-31');
  await page.getByLabel('To', { exact: true }).fill('2026-12-01');
  await page.getByRole('button', { name: 'Show', exact: true }).click();
  await expect(page.getByText('The first day must be before the last one')).toBeVisible();
  await expect(page.getByRole('button', { name: '90 days', pressed: true })).toBeVisible();
});

test('is only for organizers and explains an unknown event', async ({ browser }) => {
  const { page: customer } = await openPage(browser, { path: DASHBOARD_PATH });
  await expect(customer.getByText('You cannot open this page')).toBeVisible();

  const { page: organizer } = await openPage(browser, {
    path: '/events/unknown/dashboard',
    email: 'organizer@example.com',
  });
  await expect(organizer.getByText('Event not found')).toBeVisible();
});

test('opens from the list of events and fits a phone', async ({ browser }) => {
  const { page } = await openPage(browser, {
    email: 'organizer@example.com',
    path: '/',
    viewport: PHONE,
  });

  await page.getByRole('link', { name: /Dhaka Winter Concert/ }).click();
  await expect(page).toHaveURL(DASHBOARD_PATH);
  const getPageWidth = () => page.evaluate(() => document.documentElement.scrollWidth);
  await expect(page.getByRole('region', { name: 'Seats sold by section' })).toContainText('VIP');
  expect(await getPageWidth()).toBe(PHONE.width);

  await openBookings(page);
  await expect(page.getByRole('list', { name: 'Bookings' })).toBeAttached();
  expect(await getPageWidth()).toBe(PHONE.width);
});
