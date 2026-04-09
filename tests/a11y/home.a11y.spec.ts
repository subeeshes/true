import { test, expect } from '../../fixtures/base.fixture.js';
import { AxeBuilder } from '@axe-core/playwright';

test.describe('Accessibility Tests', { tag: '@a11y' }, () => {
    test('home page passes WCAG checks', async ({ page }) => {
        await page.goto('/');

        const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

        expect(results.violations).toEqual([]);
    });

    test('login form is accessible', async ({ page }) => {
        await page.goto('/login');

        const results = await new AxeBuilder({ page }).include('#login-form').analyze();

        expect(results.violations).toEqual([]);
    });

    test('navigation has correct ARIA structure', async ({ page }) => {
        await page.goto('/');

        await expect(page.getByRole('navigation')).toMatchAriaSnapshot(`
            - navigation:
              - link "Home"
              - link "Dashboard"
              - link "Settings"
        `);
    });
});
