import { test } from '../../fixtures/base.fixture.js';
import type { Page } from '@playwright/test';

// @percy/playwright CJS default export requires dynamic import in ESM
async function percySnapshot(
    page: Page,
    name: string,
    options?: Record<string, unknown>,
): Promise<void> {
    const percy = await import('@percy/playwright');
    const snapshot = percy.default as unknown as (
        page: Page,
        name: string,
        options?: Record<string, unknown>,
    ) => Promise<void>;
    await snapshot(page, name, options);
}

test.describe('Dashboard Visual Tests', { tag: '@visual' }, () => {
    test('dashboard renders correctly', async ({ page }) => {
        await page.goto('/dashboard');

        await percySnapshot(page, 'Dashboard - Full Page', {
            fullPage: true,
        });
    });

    test('dashboard with dynamic content masked', async ({ page }) => {
        await page.goto('/dashboard');

        await percySnapshot(page, 'Dashboard - Stable Content', {
            percyCSS: `
                [data-testid="timestamp"] { visibility: hidden; }
                [data-testid="user-avatar"] { visibility: hidden; }
            `,
        });
    });

    test('responsive layout', async ({ page }) => {
        await page.goto('/dashboard');

        await percySnapshot(page, 'Dashboard - Responsive', {
            widths: [375, 768, 1280],
        });
    });
});
