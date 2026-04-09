import { type Locator, type Page } from '@playwright/test';
import { Routes } from '../enums/routes.enum.js';

export class HomePage {
    readonly page: Page;
    readonly welcomeHeading: Locator;
    readonly dashboardLink: Locator;
    readonly settingsLink: Locator;

    constructor(page: Page) {
        this.page = page;
        this.welcomeHeading = page.getByRole('heading', { name: /welcome/i });
        this.dashboardLink = page.getByRole('link', { name: 'Dashboard' });
        this.settingsLink = page.getByRole('link', { name: 'Settings' });
    }

    async navigate(): Promise<void> {
        await this.page.goto(Routes.HOME);
    }

    async clickDashboard(): Promise<void> {
        await this.dashboardLink.click();
    }

    async clickSettings(): Promise<void> {
        await this.settingsLink.click();
    }
}
