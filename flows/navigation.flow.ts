import { HomePage } from '../pages/home.page.js';
import { NavbarComponent } from '../pages/components/navbar.component.js';

export class NavigationFlow {
    constructor(
        private homePage: HomePage,
        private navbar: NavbarComponent,
    ) {}

    async goToHomeDirectly(): Promise<void> {
        await this.homePage.navigate();
    }

    async goToHome(): Promise<void> {
        await this.navbar.clickHome();
    }

    async goToDashboard(): Promise<void> {
        await this.navbar.clickDashboard();
    }

    async goToSettings(): Promise<void> {
        await this.navbar.clickSettings();
    }

    async logout(): Promise<void> {
        await this.navbar.clickLogout();
    }
}
