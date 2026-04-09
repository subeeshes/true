import { defineConfig, devices } from '@playwright/test';
import { envConfig } from './config/env.config.js';

export default defineConfig({
    testDir: './tests',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    timeout: 60_000,

    reporter: process.env.CI
        ? [
              ['dot'],
              ['html', { open: 'never' }],
              ['json', { outputFile: 'test-results/results.json' }],
              ['junit', { outputFile: 'test-results/junit-results.xml' }],
          ]
        : [['list'], ['html', { open: 'on-failure' }]],

    expect: {
        timeout: 10_000,
    },

    use: {
        baseURL: envConfig.baseURL,
        trace: 'on-first-retry',
        screenshot: 'only-on-failure',
        video: 'on-first-retry',
        actionTimeout: 15_000,
        navigationTimeout: 30_000,
    },

    projects: [
        {
            name: 'setup',
            testMatch: /.*\.setup\.ts/,
        },
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                storageState: 'playwright/.auth/user.json',
            },
            dependencies: ['setup'],
            testIgnore: /.*\/auth\/.*/,
        },
        {
            name: 'chromium-no-auth',
            use: {
                ...devices['Desktop Chrome'],
                storageState: { cookies: [], origins: [] },
            },
            testMatch: /.*\/auth\/.*/,
        },
    ],
});
