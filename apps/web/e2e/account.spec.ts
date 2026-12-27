import { expect, test } from '@playwright/test';
import { accountButton, openPage, PHONE } from './support/helpers';

test('opens the account menu with the keyboard and signs out', async ({ browser }) => {
  const { page } = await openPage(browser, { path: '/', viewport: PHONE });
  const signOut = page.getByRole('button', { name: 'Sign out' });

  await accountButton(page).focus();
  await expect(signOut).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(page.getByText('customer@example.com')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(signOut).toBeHidden();
  await expect(accountButton(page)).toBeFocused();

  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(signOut).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/login/);
  await expect(accountButton(page)).toBeHidden();
});

test('fits the sign-in page on one screen without scrolling', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByPlaceholder('you@example.com')).toBeVisible();

  const hasScroll = () =>
    page.evaluate(() => {
      const { scrollHeight, scrollWidth, clientHeight, clientWidth } = document.documentElement;
      return scrollHeight > clientHeight || scrollWidth > clientWidth;
    });
  expect(await hasScroll()).toBe(false);

  // The picture and the form are two halves of the same size.
  const picture = await page.getByText('Choose your own seats').locator('../..').boundingBox();
  const form = await page.getByRole('region', { name: 'Sign in' }).boundingBox();
  expect(form).toMatchObject({ y: picture?.y, width: picture?.width, height: picture?.height });

  await page.setViewportSize(PHONE);
  expect(await hasScroll()).toBe(false);
});
