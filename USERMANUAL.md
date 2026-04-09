# User Manual — Playwright Web Automation Framework

## Table of Contents

1. [Introduction](#1-introduction)
2. [Prerequisites](#2-prerequisites)
3. [Installation and Setup](#3-installation-and-setup)
4. [Understanding the Architecture](#4-understanding-the-architecture)
5. [Running Tests](#5-running-tests)
6. [Writing Your First Test](#6-writing-your-first-test)
7. [Working with Page Objects](#7-working-with-page-objects)
8. [Working with Flows](#8-working-with-flows)
9. [Working with Specs](#9-working-with-specs)
10. [Working with Fixtures](#10-working-with-fixtures)
11. [API Testing](#11-api-testing)
12. [Test Data Management](#12-test-data-management)
13. [Test Tagging and Filtering](#13-test-tagging-and-filtering)
14. [Visual Regression Testing with Percy](#14-visual-regression-testing-with-percy)
15. [Accessibility Testing](#15-accessibility-testing)
16. [Multi-Environment Testing](#16-multi-environment-testing)
17. [Docker Usage](#17-docker-usage)
18. [CI/CD Pipeline](#18-cicd-pipeline)
19. [Debugging Failed Tests](#19-debugging-failed-tests)
20. [Code Quality and Linting](#20-code-quality-and-linting)
21. [AI-Assisted Development with Cursor](#21-ai-assisted-development-with-cursor)
22. [Troubleshooting](#22-troubleshooting)
23. [Quick Reference Card](#23-quick-reference-card)

---

## 1. Introduction

This framework provides a structured, scalable approach to web automation testing using Playwright and TypeScript. It follows a **Page → Flow → Spec** architecture that cleanly separates:

- **DOM knowledge** (what elements exist and how to interact with them)
- **Business logic** (what workflows users perform)
- **Test assertions** (what we expect to happen)

This separation means that when the UI changes, you only fix one page file. When business logic changes, you only update one flow. When requirements change, you modify the spec.

---

## 2. Prerequisites

Before you begin, ensure you have the following installed:

| Tool | Version | Check Command |
|---|---|---|
| Node.js | 22+ LTS | `node --version` |
| npm | 9+ | `npm --version` |
| Git | Any recent | `git --version` |
| Docker | Latest (optional) | `docker --version` |

---

## 3. Installation and Setup

### Step 1: Clone and Install

```bash
git clone <repository-url>
cd playwright-web
npm install
```

### Step 2: Install Playwright Browsers

```bash
npx playwright install
```

This downloads Chromium, Firefox, and WebKit browsers.

### Step 3: Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your application's details:

```
BASE_URL=http://localhost:3000
API_URL=http://localhost:3000/api
AUTH_USERNAME=your_test_user
AUTH_PASSWORD=your_test_password
PERCY_TOKEN=                    # Optional: for visual testing
```

### Step 4: Verify Installation

```bash
# Should compile without errors
npx tsc --noEmit

# Should list all tests
npx playwright test --list
```

---

## 4. Understanding the Architecture

### The Three Layers

Think of the architecture like a restaurant:

- **Pages** are the kitchen tools (knives, pans) — they interact with raw ingredients (DOM elements)
- **Flows** are the recipes — they combine kitchen tools into meaningful preparations
- **Specs** are the food critic — they judge whether the result meets expectations

### Layer Rules

| Rule | Pages | Flows | Specs |
|---|---|---|---|
| Can interact with DOM? | Yes | No (through pages only) | No (through flows only) |
| Can contain assertions? | No | No | Yes (all assertions) |
| Can contain business logic? | No | Yes | No |
| Receives dependencies via | Constructor (`Page`) | Constructor (page objects) | Fixtures (automatic) |

### Example Flow

```
User Story: "As a user, I can log in with valid credentials"

Spec (login.spec.ts):
  └── calls authFlow.loginAs(user, pass)
        └── Flow (auth.flow.ts):
              ├── calls loginPage.navigate()
              ├── calls loginPage.fillUsername()
              ├── calls loginPage.fillPassword()
              └── calls loginPage.clickSubmit()
                    └── Page (login.page.ts):
                          └── interacts with DOM locators
```

---

## 5. Running Tests

### Basic Commands

```bash
# Run all tests
npm test

# Run with visible browser (headed mode)
npx playwright test --headed

# Run a specific test file
npx playwright test tests/auth/login.spec.ts

# Run tests matching a name pattern
npx playwright test -g "should login"

# Run only in Chromium
npx playwright test --project=chromium
```

### Using Tags

```bash
# Smoke tests only
npm run test:smoke

# Everything except slow tests
npx playwright test --tag "not @slow"

# API tests
npx playwright test --tag @api

# Combine tags
npx playwright test --tag "@smoke or @api"
```

### Viewing Reports

After running tests, open the HTML report:

```bash
npx playwright show-report
```

---

## 6. Writing Your First Test

Let's walk through adding a complete test for a "Profile" feature.

### Step 1: Create the Page Object

```typescript
// pages/profile.page.ts
import { type Locator, type Page } from '@playwright/test';
import { Routes } from '../enums/routes.enum.js';

export class ProfilePage {
    readonly page: Page;
    readonly displayNameInput: Locator;
    readonly bioInput: Locator;
    readonly saveButton: Locator;
    readonly successMessage: Locator;

    constructor(page: Page) {
        this.page = page;
        this.displayNameInput = page.getByLabel('Display Name');
        this.bioInput = page.getByLabel('Bio');
        this.saveButton = page.getByRole('button', { name: 'Save Profile' });
        this.successMessage = page.getByRole('alert');
    }

    async navigate(): Promise<void> {
        await this.page.goto('/profile');
    }

    async fillDisplayName(name: string): Promise<void> {
        await this.displayNameInput.fill(name);
    }

    async fillBio(bio: string): Promise<void> {
        await this.bioInput.fill(bio);
    }

    async clickSave(): Promise<void> {
        await this.saveButton.click();
    }
}
```

### Step 2: Create the Flow

```typescript
// flows/profile.flow.ts
import { ProfilePage } from '../pages/profile.page.js';

export class ProfileFlow {
    constructor(private profilePage: ProfilePage) {}

    async updateProfile(name: string, bio: string): Promise<void> {
        await this.profilePage.navigate();
        await this.profilePage.fillDisplayName(name);
        await this.profilePage.fillBio(bio);
        await this.profilePage.clickSave();
    }
}
```

### Step 3: Register Fixtures

Add to `fixtures/base.fixture.ts`:

```typescript
import { ProfilePage } from '../pages/profile.page.js';
import { ProfileFlow } from '../flows/profile.flow.js';

// Add to type definitions
type PageFixtures = {
    // ...existing pages...
    profilePage: ProfilePage;
};

type FlowFixtures = {
    // ...existing flows...
    profileFlow: ProfileFlow;
};

// Add to base.extend
profilePage: async ({ page }, use) => {
    await use(new ProfilePage(page));
},
profileFlow: async ({ profilePage }, use) => {
    await use(new ProfileFlow(profilePage));
},
```

### Step 4: Write the Spec

```typescript
// tests/profile/profile.spec.ts
import { test, expect } from '../../fixtures/base.fixture.js';
import { UserFactory } from '../../test-data/factories/user.factory.js';

test.describe('Profile Feature', { tag: '@regression' }, () => {
    test('should update user profile', { tag: '@smoke' }, async ({
        profileFlow,
        profilePage,
    }) => {
        const userData = UserFactory.newProfile();

        await test.step('When the user updates their profile', async () => {
            await profileFlow.updateProfile(userData.displayName, userData.bio);
        });

        await test.step('Then a success message is shown', async () => {
            await expect(profilePage.successMessage).toBeVisible();
            await expect(profilePage.successMessage).toContainText('saved');
        });
    });
});
```

### Step 5: Verify

```bash
npx tsc --noEmit                           # Compiles
npx playwright test tests/profile/ --list   # Lists tests
```

---

## 7. Working with Page Objects

### Locator Priority

Always use semantic locators in this order:

1. `page.getByRole('button', { name: 'Submit' })` — best, tests behavior
2. `page.getByLabel('Email')` — for form inputs
3. `page.getByPlaceholder('Enter email')` — for placeholder text
4. `page.getByText('Welcome')` — for visible text content
5. `page.getByTestId('submit-btn')` — when no semantic option exists

### Component Page Objects

For reusable UI fragments (navbar, sidebar, modal), create components:

```typescript
// pages/components/sidebar.component.ts
import { type Locator, type Page } from '@playwright/test';

export class SidebarComponent {
    readonly page: Page;
    readonly menuItems: Locator;

    constructor(page: Page) {
        this.page = page;
        const sidebar = page.getByRole('complementary');
        this.menuItems = sidebar.getByRole('link');
    }

    async clickMenuItem(name: string): Promise<void> {
        await this.page.getByRole('complementary').getByRole('link', { name }).click();
    }
}
```

### Rules to Remember

- All locators are `readonly` and assigned in the constructor
- Every method returns `Promise<void>` or `Promise<string>` (explicit types)
- Never use `expect()` in a page object
- Never use XPath

---

## 8. Working with Flows

### When to Create a Flow

Create a flow when you have a multi-step user journey that:
- Spans multiple page interactions
- Is reused across multiple specs
- Represents a meaningful business operation

### Flow Best Practices

- Name methods as **actions**: `loginAs()`, `goToSettings()`, `createArticle()`
- Never name methods as assertions: ~~`verifyLoggedIn()`~~, ~~`assertPageLoads()`~~
- Flows receive page objects via constructor, not globals
- Flows never call `expect()`

### Returning Data from Flows

Flows can return data for specs to assert:

```typescript
async createArticle(title: string, body: string): Promise<string> {
    await this.articlePage.fillTitle(title);
    await this.articlePage.fillBody(body);
    await this.articlePage.clickPublish();
    return await this.articlePage.getArticleId(); // return, don't assert
}
```

---

## 9. Working with Specs

### Structure Pattern (Given/When/Then)

```typescript
test('should do something', { tag: '@regression' }, async ({ flow, page }) => {
    await test.step('Given some precondition', async () => {
        // Setup using flows
    });

    await test.step('When the user performs an action', async () => {
        // Action using flows
    });

    await test.step('Then the expected result occurs', async () => {
        // Assertions using expect()
        await expect(page.someElement).toBeVisible();
    });
});
```

### Data-Driven Tests

```typescript
import invalidData from '../../test-data/static/invalid-logins.json' with { type: 'json' };

for (const { username, password, reason } of invalidData) {
    test(`should reject: ${reason}`, { tag: '@regression' }, async ({ authFlow, loginPage }) => {
        await authFlow.attemptLogin(username, password);
        await expect(loginPage.errorMessage).toBeVisible();
    });
}
```

### Soft Assertions

Use `expect.soft()` when you want to check multiple things without stopping on the first failure:

```typescript
await test.step('Then all dashboard elements are visible', async () => {
    await expect.soft(dashboard.header).toBeVisible();
    await expect.soft(dashboard.sidebar).toBeVisible();
    await expect.soft(dashboard.mainContent).toBeVisible();
    // All three are checked, even if the first fails
});
```

---

## 10. Working with Fixtures

### How Fixtures Work

Fixtures are Playwright's dependency injection mechanism. Instead of manually creating objects in every test, fixtures create them automatically:

```typescript
// WITHOUT fixtures (verbose, repetitive)
test('test', async ({ page }) => {
    const loginPage = new LoginPage(page);
    const authFlow = new AuthFlow(loginPage);
    // ...
});

// WITH fixtures (clean, automatic)
test('test', async ({ loginPage, authFlow }) => {
    // loginPage and authFlow are created automatically
});
```

### Adding a New Fixture

1. Import the class in `fixtures/base.fixture.ts`
2. Add to the type definition (`PageFixtures` or `FlowFixtures`)
3. Add the factory function in `base.extend<>()`
4. Use in specs by name

---

## 11. API Testing

### Writing API Tests

API tests import directly from `@playwright/test` (not from `base.fixture.ts`):

```typescript
import { test, expect } from '@playwright/test';
import { apiGet } from '../../fixtures/api/api-request.helper.js';
import { UserResponseSchema, type UserResponse } from '../../fixtures/api/schemas/example.schema.js';

test('GET /users/1', { tag: '@api' }, async ({ request }) => {
    const { status, body } = await apiGet<UserResponse>(request, '/api/users/1');

    expect(status).toBe(200);
    expect(UserResponseSchema.parse(body)).toBeTruthy();
    expect(body.role).toBe('admin');
});
```

### Available API Methods

| Method | Purpose |
|---|---|
| `apiGet<T>(request, url)` | GET request, returns typed body |
| `apiPost<T>(request, url, data)` | POST request with body |
| `apiPut<T>(request, url, data)` | PUT request with body |
| `apiDelete(request, url)` | DELETE request (no body returned) |

### Creating Zod Schemas

```typescript
import { z } from 'zod/v4';

export const ArticleSchema = z.object({
    id: z.number(),
    title: z.string(),
    body: z.string(),
    tags: z.array(z.string()),
});

export type Article = z.infer<typeof ArticleSchema>;
```

---

## 12. Test Data Management

### Three Data Sources

| Source | When to Use | Example |
|---|---|---|
| **Environment variables** | Authentication credentials | `envConfig.auth.username` |
| **Faker factories** | Dynamic test data (non-auth) | `UserFactory.newProfile()` |
| **Static JSON** | Edge cases, negative tests | `invalid-logins.json` |

### Using Factories

```typescript
import { UserFactory } from '../../test-data/factories/user.factory.js';
import { ArticleFactory } from '../../test-data/factories/article.factory.js';

const user = UserFactory.newProfile();   // { displayName, bio, email }
const article = ArticleFactory.newArticle(); // { title, body, tags }
```

### Creating a New Factory

```typescript
// test-data/factories/order.factory.ts
import { faker } from '@faker-js/faker';

export class OrderFactory {
    static newOrder(): { product: string; quantity: number; note: string } {
        return {
            product: faker.commerce.productName(),
            quantity: faker.number.int({ min: 1, max: 10 }),
            note: faker.lorem.sentence(),
        };
    }
}
```

### Important Rule

**Never use Faker for login credentials.** Login tests must use environment-backed seeded credentials (`envConfig.auth.username`). Faker is for non-authentication data only.

---

## 13. Test Tagging and Filtering

### Available Tags

| Tag | Purpose |
|---|---|
| `@smoke` | Critical happy-path tests (run on every PR) |
| `@regression` | Full coverage tests (run nightly) |
| `@critical` | Business-critical flows (run on PR + nightly) |
| `@slow` | Tests >30 seconds (nightly only) |
| `@visual` | Percy visual regression |
| `@a11y` | Accessibility checks |
| `@api` | API-only tests (no browser) |

### Applying Tags

```typescript
// Single tag
test('my test', { tag: '@smoke' }, async () => {});

// Multiple tags
test('my test', { tag: ['@smoke', '@critical'] }, async () => {});

// Tag a describe block (applies to all tests inside)
test.describe('Feature', { tag: '@critical' }, () => {
    test('test 1', async () => {}); // inherits @critical
    test('test 2', { tag: '@smoke' }, async () => {}); // has @critical AND @smoke
});
```

### Filtering

```bash
npx playwright test --tag @smoke          # Only smoke
npx playwright test --tag "not @slow"     # Everything except slow
npx playwright test --tag "@smoke or @api" # Smoke OR API
npx playwright test --tag "@critical and @smoke" # Both tags
```

---

## 14. Visual Regression Testing with Percy

### Prerequisites

1. Create an account at [percy.io](https://percy.io)
2. Create a project and get your `PERCY_TOKEN`
3. Add `PERCY_TOKEN` to your `.env` file

### Running Visual Tests

```bash
# With Percy (snapshots sent to Percy cloud)
PERCY_TOKEN=your_token npx percy exec -- npx playwright test --tag @visual

# Or use the npm script
npm run test:visual

# Without Percy (test logic runs but snapshots are skipped)
npm run test:visual:local
```

### Writing Visual Tests

```typescript
import { test } from '../../fixtures/base.fixture.js';

test.describe('Visual Tests', { tag: '@visual' }, () => {
    test('page looks correct', async ({ page }) => {
        await page.goto('/dashboard');

        const percy = await import('@percy/playwright');
        const snapshot = percy.default;

        await snapshot(page, 'Dashboard - Full Page', {
            fullPage: true,
            percyCSS: `
                [data-testid="timestamp"] { visibility: hidden; }
            `,
        });
    });
});
```

### Reviewing Visual Diffs

1. Percy builds appear in your Percy dashboard
2. Visual diffs show side-by-side comparisons
3. Approve changes to update the baseline
4. Reject changes to flag regressions

---

## 15. Accessibility Testing

### Writing A11y Tests

```typescript
import { test, expect } from '../../fixtures/base.fixture.js';
import { AxeBuilder } from '@axe-core/playwright';

test('page is accessible', { tag: '@a11y' }, async ({ page }) => {
    await page.goto('/');

    const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();

    expect(results.violations).toEqual([]);
});
```

### Scoping Checks

```typescript
// Check only a specific section
const results = await new AxeBuilder({ page })
    .include('#main-content')
    .exclude('.third-party-widget')
    .analyze();
```

### ARIA Tree Assertions

```typescript
await expect(page.getByRole('navigation')).toMatchAriaSnapshot(`
    - navigation:
      - link "Home"
      - link "Dashboard"
`);
```

---

## 16. Multi-Environment Testing

### Environment Files

| File | Purpose | Committed? |
|---|---|---|
| `.env.example` | Template with placeholder values | Yes |
| `.env` | Local development | No (gitignored) |
| `.env.dev` | Development server | No |
| `.env.staging` | Staging server | No |
| `.env.production` | Production (smoke-only) | No |

### Switching Environments

```bash
# Default (uses .env)
npm test

# Development
npm run test:dev

# Staging
npm run test:staging

# Production (smoke only)
npm run test:prod

# Custom environment
TEST_ENV=custom npx playwright test
```

The framework automatically loads `.env.{TEST_ENV}` based on the `TEST_ENV` variable.

---

## 17. Docker Usage

### Why Docker?

Docker ensures consistent test execution across all environments by using Playwright's official image with pre-installed browsers.

### Running Tests in Docker

```bash
# Run all tests
npm run docker:test

# Run smoke tests
npm run docker:test:smoke

# Open a debug shell
npm run docker:shell

# Run against staging in Docker
TEST_ENV=staging docker compose up --build --abort-on-container-exit
```

### Version Pinning

The Playwright npm package version in `package.json` **must match** the Docker image tag in `Dockerfile` and `Jenkinsfile`. A version mismatch causes "browser not found" errors.

When upgrading Playwright:
1. Update `@playwright/test` in `package.json`
2. Update the image tag in `Dockerfile`
3. Update the image tag in `Jenkinsfile`
4. Run `npx playwright install` locally

---

## 18. CI/CD Pipeline

### Jenkins Pipeline Overview

The `Jenkinsfile` defines a declarative pipeline:

| Trigger | Tests Run | Duration |
|---|---|---|
| PR commit | `@smoke`, `@critical`, `@api` | ~5 minutes |
| Merge to main | All except `@slow` | ~15 minutes |
| Nightly cron | All tags + Percy visual | ~30 minutes |

### Required Jenkins Plugins

- Docker Pipeline
- Bitbucket Branch Source
- HTML Publisher
- JUnit

### Jenkins Credentials

| Credential ID | Type | Purpose |
|---|---|---|
| `percy-token` | Secret text | Percy visual testing token |

### Viewing Results

- **JUnit**: Test results appear in Jenkins test trend
- **HTML Report**: Playwright HTML report is published via HTML Publisher
- **Artifacts**: `playwright-report/` and `test-results/` are archived

---

## 19. Debugging Failed Tests

### View the HTML Report

```bash
npx playwright show-report
```

### Use Traces

Traces are captured on first retry. Open them:

```bash
npx playwright show-trace test-results/path-to-trace.zip
```

The trace viewer shows:
- Every action performed
- Screenshots at each step
- Network requests
- Console logs

### Run in Headed Mode

```bash
npx playwright test tests/auth/login.spec.ts --headed
```

### Run in Debug Mode

```bash
npx playwright test tests/auth/login.spec.ts --debug
```

This opens the Playwright Inspector with step-by-step execution.

### Use UI Mode

```bash
npx playwright test --ui
```

Interactive mode with watch, time-travel, and selector picking.

### Common Failure Patterns

| Symptom | Likely Cause | Fix |
|---|---|---|
| Timeout waiting for element | Selector changed | Update locator in page object |
| `expect().toBeVisible()` fails | Element not rendered | Check page load, add `waitForURL` |
| "browser not found" in Docker | Version mismatch | Sync npm version with Docker image tag |
| Auth setup fails | Wrong credentials | Check `.env` values |
| Tests pass locally, fail in CI | Environment diff | Check `TEST_ENV`, `baseURL` |

---

## 20. Code Quality and Linting

### Pre-Commit Hooks

When you `git commit`, Husky automatically runs:
1. `eslint --fix` on staged `.ts` files
2. `prettier --write` on staged files

If linting fails, the commit is blocked.

### Manual Commands

```bash
# Run ESLint
npm run lint

# Auto-fix ESLint issues
npm run lint:fix

# Format all files
npm run format

# TypeScript type check
npx tsc --noEmit
```

### Key ESLint Rules

| Rule | Effect |
|---|---|
| `no-explicit-any` | Blocks `any` type |
| `no-floating-promises` | All promises must be awaited |
| `missing-playwright-await` | Catches missing awaits on Playwright actions |
| `no-page-pause` | Blocks `page.pause()` in committed code |
| `no-skipped-test` | Blocks `test.skip()` (use `test.fixme()`) |
| `no-console` | Blocks `console.log` |

---

## 21. AI-Assisted Development with Cursor

### Cursor Rules

The `.cursor/rules/` directory contains 10 rule files that guide AI code generation:

| File | Scope |
|---|---|
| `orchestrator.mdc` | Master rules (MUST/SHOULD/WON'T) |
| `selectors.mdc` | Locator strategy |
| `page-objects.mdc` | POM structure |
| `fixtures.mdc` | Fixture registration |
| `test-standards.mdc` | Page → Flow → Spec rules |
| `api-testing.mdc` | API helper + Zod patterns |
| `data-strategy.mdc` | Test data management |
| `visual-testing.mdc` | Percy setup |
| `accessibility.mdc` | axe-core patterns |
| `timeouts-retries.mdc` | Timeout hierarchy |

### How It Works

When you ask Cursor to generate code in this project, the AI:
1. Reads the relevant rule file based on the file location
2. Follows the MUST/SHOULD/WON'T constitution
3. Generates code that follows the Page → Flow → Spec pattern
4. Uses correct imports, return types, and locator strategies

### Tips for AI-Assisted Development

- Ask Cursor to "create a new page object for the Settings page" — it will follow `page-objects.mdc`
- Ask Cursor to "write a login test" — it will follow `test-standards.mdc`
- Ask Cursor to "add an API test for articles" — it will follow `api-testing.mdc`

---

## 22. Troubleshooting

### "No tests found"

- Check that test files are in the `tests/` directory
- Check that file names end with `.spec.ts` or `.setup.ts`
- Verify `playwright.config.ts` has `testDir: './tests'`

### "Cannot find module"

- Ensure import paths end with `.js` (ESM requirement)
- Run `npx tsc --noEmit` to find type errors

### "storageState file not found"

- The `playwright/.auth/` directory needs to exist
- The `setup` project must run first (check project dependencies in config)

### ESLint errors after a change

```bash
npm run lint:fix   # Auto-fix most issues
npm run format     # Fix formatting
```

### Docker "browser not found"

- Sync Playwright npm version with Docker image tag
- Both `Dockerfile` and `Jenkinsfile` must reference the same image

### Tests pass locally but fail in CI

- Check `TEST_ENV` is set correctly in Jenkins
- Verify `BASE_URL` points to the right server
- Check if the app is running and accessible from the CI environment

---

## 23. Quick Reference Card

### Most Common Commands

```bash
npm test                              # Run all tests
npm run test:smoke                    # Smoke tests only
npx playwright test --headed          # See the browser
npx playwright test --debug           # Step-through debugger
npx playwright test --ui              # Interactive UI mode
npx playwright show-report            # View HTML report
npx tsc --noEmit                      # Type check
npm run lint                          # Lint check
```

### Adding a New Feature Test (Checklist)

1. [ ] Create `pages/{name}.page.ts` with locators + actions
2. [ ] Create `flows/{name}.flow.ts` with business workflows
3. [ ] Register both in `fixtures/base.fixture.ts`
4. [ ] Create `tests/{feature}/{name}.spec.ts` with tagged tests
5. [ ] Add `test.step()` for Given/When/Then grouping
6. [ ] Verify: `npx tsc --noEmit && npx playwright test --list`
7. [ ] Run: `npx playwright test tests/{feature}/`

### Layer Rules Cheat Sheet

```
Pages:  DOM only    | No expect() | No business logic | Returns data
Flows:  Logic only  | No expect() | No DOM access     | Composes pages
Specs:  Assert only | All expect()| No DOM access     | Uses flows
```

### File Naming Quick Reference

```
Page:       login.page.ts          → LoginPage
Component:  navbar.component.ts    → NavbarComponent
Flow:       auth.flow.ts           → AuthFlow
Spec:       login.spec.ts          → (describe block)
Visual:     dashboard.visual.spec.ts
A11y:       home.a11y.spec.ts
Factory:    user.factory.ts        → UserFactory
Schema:     example.schema.ts      → UserResponseSchema
```
