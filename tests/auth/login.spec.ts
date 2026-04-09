import { test, expect } from '../../fixtures/base.fixture.js';
import { envConfig } from '../../config/env.config.js';
import invalidLogins from '../../test-data/static/invalid-logins.json' with { type: 'json' };

test.describe('Login Feature', { tag: '@critical' }, () => {
    test(
        'should login with valid seeded credentials',
        { tag: '@smoke' },
        async ({ authFlow, homePage }) => {
            await test.step('Given the user logs in with seeded credentials', async () => {
                await authFlow.loginAs(envConfig.auth.username, envConfig.auth.password);
            });

            await test.step('Then the home page is displayed', async () => {
                await expect(homePage.welcomeHeading).toBeVisible();
            });
        },
    );

    test(
        'should show error for invalid credentials',
        { tag: '@regression' },
        async ({ authFlow, loginPage }) => {
            await test.step('Given the user attempts login with bad credentials', async () => {
                await authFlow.attemptLogin('wrong-user', 'wrong-pass');
            });

            await test.step('Then an error message is displayed', async () => {
                await expect(loginPage.errorMessage).toBeVisible();
                await expect(loginPage.errorMessage).toContainText('Invalid');
            });
        },
    );

    for (const { username, password, reason } of invalidLogins) {
        test(
            `should reject login: ${reason}`,
            { tag: '@regression' },
            async ({ authFlow, loginPage }) => {
                await authFlow.attemptLogin(username, password);
                await expect(loginPage.errorMessage).toBeVisible();
            },
        );
    }
});
