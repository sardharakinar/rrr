import { expect, test } from '@playwright/test';
import { WEB_URL } from './config';
import { register } from './support';

test.describe('accounts', () => {
  test('guest visiting /profile is sent to login and returned afterwards', async ({ page }) => {
    await page.goto('/profile');
    await expect(page).toHaveURL(/\/login\?next=%2Fprofile$/);
  });

  test('register logs in with an HttpOnly cookie and survives reload', async ({ page, context }) => {
    const { username } = await register(page);
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await expect(page.getByRole('link', { name: username })).toBeVisible();
    const cookie = (await context.cookies()).find((item) => item.name === 'sc_session');
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Lax');
    expect(await page.evaluate(() => document.cookie)).not.toContain('sc_session');
    await page.reload();
    await expect(page.getByRole('link', { name: username })).toBeVisible();
  });

  test('duplicate email shows a field error', async ({ page, browser }) => {
    const { email } = await register(page);
    const other = await (await browser.newContext()).newPage();
    await register(other, { email: email.toUpperCase() }, { expectSuccess: false });
    await expect(other.getByText('This email is already registered')).toBeVisible();
  });

  test('password change signs out other devices; logout and re-login work', async ({ page, browser }) => {
    const account = await register(page);
    const otherDevice = await (await browser.newContext()).newPage();
    await otherDevice.goto('/login');
    await otherDevice.getByLabel('Email').fill(account.email);
    await otherDevice.getByLabel('Password', { exact: true }).fill(account.password);
    await otherDevice.getByRole('button', { name: 'Log in' }).click();
    await expect(otherDevice.getByRole('link', { name: account.username })).toBeVisible();

    await page.goto('/profile');
    await page.getByLabel('Current password').fill(account.password);
    await page.getByLabel('New password', { exact: true }).fill('another-pass-456');
    await page.getByLabel('Confirm new password').fill('another-pass-456');
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.getByText('Password updated')).toBeVisible();

    await otherDevice.reload();
    await expect(otherDevice.getByRole('link', { name: 'Log in' })).toBeVisible();

    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await page.goto('/login?next=%2F%2Fevil.example');
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password', { exact: true }).fill('another-pass-456');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/`);
  });

  test('deleting the account requires the password and removes it', async ({ page }) => {
    const account = await register(page);
    await page.goto('/profile');
    await page.getByRole('button', { name: 'Delete my account' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Confirm with your password').fill('wrong-password');
    await dialog.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(dialog.getByText('Password is incorrect')).toBeVisible();
    await dialog.getByLabel('Confirm with your password').fill(account.password);
    await dialog.getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await page.goto('/login');
    await page.getByLabel('Email').fill(account.email);
    await page.getByLabel('Password', { exact: true }).fill(account.password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
  });
});
