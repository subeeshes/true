import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/login.page.js';
import { HomePage } from '../pages/home.page.js';
import { NavbarComponent } from '../pages/components/navbar.component.js';
import { AuthFlow } from '../flows/auth.flow.js';
import { NavigationFlow } from '../flows/navigation.flow.js';

type PageFixtures = {
    loginPage: LoginPage;
    homePage: HomePage;
    navbar: NavbarComponent;
};

type FlowFixtures = {
    authFlow: AuthFlow;
    navigationFlow: NavigationFlow;
};

export const test = base.extend<PageFixtures & FlowFixtures>({
    loginPage: async ({ page }, use) => {
        await use(new LoginPage(page));
    },
    homePage: async ({ page }, use) => {
        await use(new HomePage(page));
    },
    navbar: async ({ page }, use) => {
        await use(new NavbarComponent(page));
    },
    authFlow: async ({ loginPage }, use) => {
        await use(new AuthFlow(loginPage));
    },
    navigationFlow: async ({ homePage, navbar }, use) => {
        await use(new NavigationFlow(homePage, navbar));
    },
});

export { expect };
