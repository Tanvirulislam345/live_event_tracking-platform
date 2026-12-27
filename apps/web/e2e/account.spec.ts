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

test('shows and hides the password without losing it', async ({ page }) => {
  await page.goto('/login');
  const password = page.getByLabel('Password', { exact: true });
  await password.fill('my secret');
  await expect(password).toHaveAttribute('type', 'password');

  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(password).toHaveValue('my secret');
  // It must not send the form.
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('You are not signed in')).toBeHidden();

  await password.focus();
  await page.keyboard.press('Tab');
  const hide = page.getByRole('button', { name: 'Hide password' });
  await expect(hide).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue('my secret');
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
