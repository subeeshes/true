import { type Page } from '@playwright/test';

export async function mockApiRoute(
    page: Page,
    urlPattern: string,
    responseBody: unknown,
    status = 200,
): Promise<void> {
    await page.route(urlPattern, (route) =>
        route.fulfill({
            status,
            contentType: 'application/json',
            body: JSON.stringify(responseBody),
        }),
    );
}

export async function mockApiError(
    page: Page,
    urlPattern: string,
    status = 500,
    message = 'Internal Server Error',
): Promise<void> {
    await page.route(urlPattern, (route) =>
        route.fulfill({
            status,
            contentType: 'application/json',
            body: JSON.stringify({ error: message }),
        }),
    );
}
