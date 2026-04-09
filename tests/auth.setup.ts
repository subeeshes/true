import { test as setup, expect } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const authFile = path.join(__dirname, '../playwright/.auth/user.json');

setup('authenticate', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(process.env.AUTH_USERNAME!);
    await page.getByLabel('Password').fill(process.env.AUTH_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('/dashboard');
    await expect(page).toHaveURL(/.*dashboard/);
    await page.context().storageState({ path: authFile });
});
