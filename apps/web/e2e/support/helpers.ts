import { expect, type Browser, type Locator, type Page } from '@playwright/test';

export const EVENT_PATH = '/events/dhaka-winter-concert';
/** Its holds last only one minute in these tests. */
export const SHORT_HOLD_PATH = '/events/chattogram-theatre-night';
export const PHONE = { width: 360, height: 740 };
/** Presses only the first button of the fake gateway and not the two longer ones. */
export const SUCCEED = /^Succeed$/;

const PASSWORD = 'test-password';

interface VisitOptions {
  email?: string;
  path?: string;
  viewport?: { width: number; height: number };
}

/** Signs in with its own browser profile, like another person on another device. */
export async function openPage(browser: Browser, options: VisitOptions = {}) {
  const context = await browser.newContext({ viewport: options.viewport });
  const page = await context.newPage();

  await page.goto(options.path ?? EVENT_PATH);
  await page.getByLabel('Email').fill(options.email ?? 'customer@example.com');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();

  return { page, context };
}

/** The avatar at the top right. It opens the menu with the button to sign out. */
export function accountButton(page: Page): Locator {
  return page.getByRole('button', { name: /^Your account/ });
}

export async function openSeatMap(browser: Browser, options?: VisitOptions) {
  const visit = await openPage(browser, options);
  await expect(visit.page.getByRole('grid', { name: 'Seats' })).toBeVisible();
  return visit;
}

/** The name is what a screen reader says, so the state is tested without looking at colours. */
export function seat(page: Page, label: string, state?: string): Locator {
  return page.getByRole('button', { name: new RegExp(`^${label}, ${state ?? ''}`) });
}

/** Only one section is on the screen, so a test opens the one with its seats first. */
export async function openSection(page: Page, name: string) {
  const tab = page.getByRole('group', { name: 'Section' }).getByRole('button', {
    name: new RegExp(`^${name}`),
  });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-pressed', 'true');
}

/** Ends on the checkout page. All seats must be in this section. */
export async function holdSeats(page: Page, section: string, labels: string[]) {
  await openSection(page, section);
  for (const label of labels) await seat(page, label).click();
  await page.getByRole('button', { name: /^Hold \d/ }).click();
  await page.waitForURL(/\/checkout\//);
}

/** Presses a button of the fake gateway and comes back to the checkout. */
export async function payWith(page: Page, button: string | RegExp) {
  await page.getByRole('button', { name: /^Pay [\d,]+ BDT$/ }).click();
  await page.getByRole('button', { name: button }).click();
  await page.getByRole('link', { name: 'Back to your booking' }).click();
}
