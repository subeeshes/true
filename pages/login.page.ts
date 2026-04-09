import { type Locator, type Page } from '@playwright/test';
import { Routes } from '../enums/routes.enum.js';

export class LoginPage {
    readonly page: Page;
    readonly usernameInput: Locator;
    readonly passwordInput: Locator;
    readonly submitButton: Locator;
    readonly errorMessage: Locator;

    constructor(page: Page) {
        this.page = page;
        this.usernameInput = page.getByLabel('Username');
        this.passwordInput = page.getByLabel('Password');
        this.submitButton = page.getByRole('button', { name: 'Sign in' });
        this.errorMessage = page.getByRole('alert');
    }

    async navigate(): Promise<void> {
        await this.page.goto(Routes.LOGIN);
    }

    async fillUsername(username: string): Promise<void> {
        await this.usernameInput.fill(username);
    }

    async fillPassword(password: string): Promise<void> {
        await this.passwordInput.fill(password);
    }

    async clickSubmit(): Promise<void> {
        await this.submitButton.click();
    }

    async getErrorText(): Promise<string> {
        return await this.errorMessage.innerText();
    }
}
