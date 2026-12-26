import { expect, type Browser, type Locator, type Page } from '@playwright/test';

export const EVENT_PATH = '/events/dhaka-winter-concert';
export const PHONE = { width: 360, height: 740 };

const PASSWORD = 'test-password';

/** Opens the seat map in its own browser profile, like a second customer on another device. */
export async function openSeatMap(
  browser: Browser,
  options: { email?: string; viewport?: { width: number; height: number } } = {},
) {
  const context = await browser.newContext({ viewport: options.viewport });
  const page = await context.newPage();

  await page.goto(EVENT_PATH);
  await page.getByLabel('Email').fill(options.email ?? 'customer@example.com');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('grid', { name: 'Seats' })).toBeVisible();

  return { page, context };
}

/** The name is what a screen reader says, so the state is tested without looking at colours. */
export function seat(page: Page, label: string, state?: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^${label}, ${state ?? ''}`) });
}

export async function holdSeats(page: Page, labels: string[]) {
  for (const label of labels) await seat(page, label).click();
  await page.getByRole('button', { name: /^Hold \d/ }).click();
  await expect(page.getByText('held for you')).toBeVisible();
  await page.getByRole('button', { name: 'Choose more seats' }).click();
}
