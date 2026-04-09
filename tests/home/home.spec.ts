import { test, expect } from '../../fixtures/base.fixture.js';

test.describe('Home Page', { tag: '@regression' }, () => {
    test('should display welcome heading', { tag: '@smoke' }, async ({ homePage }) => {
        await test.step('Given the user navigates to the home page', async () => {
            await homePage.navigate();
        });

        await test.step('Then the welcome heading is visible', async () => {
            await expect(homePage.welcomeHeading).toBeVisible();
        });
    });

    test('should have navigation links', { tag: '@smoke' }, async ({ homePage, navbar }) => {
        await test.step('Given the user is on the home page', async () => {
            await homePage.navigate();
        });

        await test.step('Then navigation links are visible', async () => {
            await expect(navbar.homeLink).toBeVisible();
            await expect(navbar.dashboardLink).toBeVisible();
            await expect(navbar.settingsLink).toBeVisible();
        });
    });

    test(
        'should navigate to dashboard via navbar',
        { tag: '@regression' },
        async ({ homePage, navigationFlow, page }) => {
            await test.step('Given the user is on the home page', async () => {
                await homePage.navigate();
            });

            await test.step('When the user clicks Dashboard in the navbar', async () => {
                await navigationFlow.goToDashboard();
            });

            await test.step('Then the URL contains dashboard', async () => {
                await expect(page).toHaveURL(/.*dashboard/);
            });
        },
    );
});
