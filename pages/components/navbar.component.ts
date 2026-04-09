import { type Locator, type Page } from '@playwright/test';

export class NavbarComponent {
    readonly page: Page;
    readonly homeLink: Locator;
    readonly dashboardLink: Locator;
    readonly settingsLink: Locator;
    readonly userMenuButton: Locator;
    readonly logoutButton: Locator;

    constructor(page: Page) {
        this.page = page;
        const nav = page.getByRole('navigation');
        this.homeLink = nav.getByRole('link', { name: 'Home' });
        this.dashboardLink = nav.getByRole('link', { name: 'Dashboard' });
        this.settingsLink = nav.getByRole('link', { name: 'Settings' });
        this.userMenuButton = nav.getByRole('button', { name: /user menu/i });
        this.logoutButton = nav.getByRole('menuitem', { name: 'Logout' });
    }

    async clickHome(): Promise<void> {
        await this.homeLink.click();
    }

    async clickDashboard(): Promise<void> {
        await this.dashboardLink.click();
    }

    async clickSettings(): Promise<void> {
        await this.settingsLink.click();
    }

    async openUserMenu(): Promise<void> {
        await this.userMenuButton.click();
    }

    async clickLogout(): Promise<void> {
        await this.openUserMenu();
        await this.logoutButton.click();
    }
}
