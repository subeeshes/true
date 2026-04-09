import { LoginPage } from '../pages/login.page.js';

export class AuthFlow {
    constructor(private loginPage: LoginPage) {}

    async loginAs(username: string, password: string): Promise<void> {
        await this.loginPage.navigate();
        await this.loginPage.fillUsername(username);
        await this.loginPage.fillPassword(password);
        await this.loginPage.clickSubmit();
    }

    async attemptLogin(username: string, password: string): Promise<void> {
        await this.loginPage.navigate();
        await this.loginPage.fillUsername(username);
        await this.loginPage.fillPassword(password);
        await this.loginPage.clickSubmit();
    }
}
