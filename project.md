# Playwright Web Automation Framework -- Design Document

## 1. Vision

A production-ready, AI-assisted Playwright test automation framework using TypeScript. Built on Playwright's official best practices and structured around a strict **Page -> Flow -> Spec** layered architecture that separates DOM knowledge, business logic, and test assertions into distinct, independently maintainable layers.

---

## 2. Architecture: Page -> Flow -> Spec

The framework enforces a three-layer abstraction. Each layer has a single responsibility and a single reason to change.

```
┌─────────────────────────────────────────────────────────┐
│                     SPEC (tests/)                       │
│  Test scenarios. Uses flows for actions. Owns all       │
│  assertions. Organized by feature area.                 │
│  Changes when: test requirements change                 │
├─────────────────────────────────────────────────────────┤
│                     FLOW (flows/)                       │
│  Business workflows. Orchestrates multiple page         │
│  actions into meaningful operations.                    │
│  Changes when: business logic / user journey changes    │
├─────────────────────────────────────────────────────────┤
│                     PAGE (pages/)                       │
│  DOM representation. Owns locators and atomic           │
│  single-page actions. No business logic.                │
│  Changes when: UI markup changes                        │
├─────────────────────────────────────────────────────────┤
│                   BROWSER DOM                           │
└─────────────────────────────────────────────────────────┘
```

### 2.1 Why Three Layers?

| Problem with flat tests                      | How Page -> Flow -> Spec solves it                                                                 |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| A selector change breaks 50 tests            | Selector lives in ONE page file. Fix once.                                                         |
| Login steps duplicated in every test         | `AuthFlow.loginAs()` is called once per spec.                                                      |
| Tests mix DOM details with business intent   | Specs read like requirements; DOM is hidden in pages.                                              |
| Hard to tell what changed when a test breaks | Pages break = UI changed. Flows break = business logic changed. Specs break = requirement changed. |

---

## 3. Layer Definitions

### 3.1 Pages (`pages/`)

A Page class represents a single page or a reusable component of the application. It owns:

- **Locators**: `readonly` Playwright `Locator` objects assigned in the constructor
- **Atomic actions**: async methods that perform a single interaction (fill, click, read)
- **No assertions**: pages never call `expect()`
- **Single-page navigation only**: a page may have a `navigate()` method for going to its own URL (`page.goto('/login')`), but cross-page navigation sequences belong in flows

**Locator priority** (per Playwright best practices):

1. `getByRole()` -- tests behavior, survives CSS/ID changes
2. `getByLabel()` -- tied to accessible form labels
3. `getByPlaceholder()` -- tied to input hint text
4. `getByText()` -- matches visible content
5. `getByTestId()` -- fallback when no semantic option exists
6. **Escape hatch**: narrowly-scoped CSS selector -- only when levels 1-5 are genuinely impossible (e.g., third-party widgets with no accessible attributes). Must include a code comment explaining why semantic locators were insufficient.

**Strongly discouraged** (require justification comment):

- CSS class selectors (`.btn-primary`), ID selectors (`#submit`)

**Forbidden** (no exceptions):

- XPath selectors

**Example**:

```typescript
// pages/login.page.ts
import { type Locator, type Page } from '@playwright/test';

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
        await this.page.goto('/login');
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
}
```

**Components** (`pages/components/`) follow the same pattern but represent reusable UI fragments (navbar, sidebar, modal). They are composed into page objects when needed.

### 3.2 Flows (`flows/`)

A Flow class orchestrates multiple page actions into a meaningful business operation. It owns:

- **Multi-step workflows**: sequences of page actions that represent a user journey
- **Conditional logic**: branching based on user role, state, or input
- **Data passing**: thread data between page actions (e.g., capture created ID for later use)
- **No direct DOM access**: flows call page methods, never `page.locator()` directly
- **No assertions**: flows never call `expect()`

**Example**:

```typescript
// flows/auth.flow.ts
import { LoginPage } from '../pages/login.page';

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
        // Does NOT assert success or failure -- the spec decides what to expect
    }
}
```

Note: `loginAs()` and `attemptLogin()` perform the same DOM steps. The naming signals intent to the spec author: `loginAs` is for happy-path setups; `attemptLogin` is for scenarios where the outcome is unknown and the spec will assert it.

### 3.3 Specs (`tests/`)

A Spec file defines test scenarios for a feature area. It owns:

- **All assertions**: `expect()`, `expect.soft()`, web-first assertions only
- **Test structure**: `test.describe()`, `test()`, `test.step()`, `test.beforeEach()`
- **Test data**: imports factories or static data
- **High-level intent**: reads like a requirements document, not like DOM manipulation

**Organized by feature**, not by type:

```
tests/
├── auth.setup.ts           -- setup project (authentication)
├── auth/
│   └── login.spec.ts       -- login feature tests (unauthenticated)
├── home/
│   └── home.spec.ts        -- home page feature tests (authenticated)
├── api/
│   └── example-api.spec.ts -- API tests with Zod validation
├── visual/
│   └── dashboard.visual.spec.ts -- Percy visual regression (@visual)
└── a11y/
    └── home.a11y.spec.ts   -- accessibility checks (@a11y)
```

**Example** (login specs run unauthenticated -- no setup dependency):

```typescript
// tests/auth/login.spec.ts
import { test, expect } from '../../fixtures/base.fixture';
import { envConfig } from '../../config/env.config';
import invalidLogins from '../../test-data/static/invalid-logins.json';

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

    // Data-driven negative tests from static JSON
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
```

Note: Login specs use **seeded env credentials** for valid-login and **static JSON** for negative cases. Faker factories are never used for authentication scenarios.

---

## 4. Fixtures: Dependency Injection

All pages, flows, and API helpers are wired via Playwright custom fixtures. Tests never manually instantiate anything.

```typescript
// fixtures/base.fixture.ts
import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/login.page';
import { HomePage } from '../pages/home.page';
import { NavbarComponent } from '../pages/components/navbar.component';
import { AuthFlow } from '../flows/auth.flow';
import { NavigationFlow } from '../flows/navigation.flow';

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
```

**Key rule**: Every UI/E2E test file imports `test` and `expect` from `fixtures/base.fixture.ts`, never from `@playwright/test` directly. **Exception**: API-only specs that do not use POM fixtures may import from `@playwright/test` directly (see Section 6). `tests/auth.setup.ts` also imports from `@playwright/test` since it is a setup file, not a test spec.

---

## 5. Authentication

Uses Playwright's recommended **setup project with dependencies** pattern, with explicit separation of authenticated and unauthenticated test suites.

### Setup project

```typescript
// tests/auth.setup.ts
import { test as setup, expect } from '@playwright/test';
import path from 'path';

const authFile = path.join(__dirname, '../playwright/.auth/user.json');

setup('authenticate', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(process.env.AUTH_USERNAME!);
    await page.getByLabel('Password').fill(process.env.AUTH_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL('/dashboard');
    await page.context().storageState({ path: authFile });
});
```

### Project matrix: authenticated vs unauthenticated

Config defines both authenticated and unauthenticated projects. Login/signup tests run without stored auth state so they always start from a clean anonymous session.

```typescript
// in playwright.config.ts
projects: [
    // Auth setup -- runs first, saves storageState
    { name: 'setup', testMatch: /.*\.setup\.ts/ },

    // Authenticated tests -- depend on setup, start logged in
    {
        name: 'chromium',
        use: {
            ...devices['Desktop Chrome'],
            storageState: 'playwright/.auth/user.json',
        },
        dependencies: ['setup'],
        testIgnore: /.*\/auth\/.*/, // exclude login/signup specs
    },

    // Unauthenticated tests -- no dependency on setup, no storageState
    {
        name: 'chromium-no-auth',
        use: {
            ...devices['Desktop Chrome'],
            storageState: { cookies: [], origins: [] }, // clean anonymous state
        },
        testMatch: /.*\/auth\/.*/, // only login/signup specs
    },

    // firefox, webkit similarly...
];
```

**Key rules**:

- `tests/auth/*.spec.ts` always run unauthenticated (via `chromium-no-auth`)
- All other test folders run authenticated (via `chromium`, which depends on `setup`)
- `playwright/.auth/` is gitignored (contains sensitive cookies)

---

## 6. API Testing with Zod

### Schema Definition

```typescript
// fixtures/api/schemas/example.schema.ts
import { z } from 'zod';

export const UserResponseSchema = z.object({
    id: z.number(),
    username: z.string(),
    email: z.string().email(),
    role: z.enum(['admin', 'editor', 'viewer']),
});

export type UserResponse = z.infer<typeof UserResponseSchema>;
```

### Generic API Request Helper

Uses typed methods instead of dynamic string indexing. Throws on non-JSON responses (e.g., 204 No Content) to surface unexpected content types early. Use `apiDelete` for endpoints that return empty responses.

```typescript
// fixtures/api/api-request.helper.ts
import { type APIRequestContext, type APIResponse } from '@playwright/test';

interface ApiResponse<T> {
    status: number;
    body: T;
    headers: Record<string, string>;
}

interface ApiEmptyResponse {
    status: number;
    headers: Record<string, string>;
}

async function parseJson<T>(response: APIResponse): Promise<T> {
    const contentType = response.headers()['content-type'] || '';
    if (!contentType.includes('application/json')) {
        throw new Error(
            `Expected JSON response but got '${contentType}' (status ${response.status()})`,
        );
    }
    return (await response.json()) as T;
}

export async function apiGet<T>(request: APIRequestContext, url: string): Promise<ApiResponse<T>> {
    const response = await request.get(url);
    return {
        status: response.status(),
        body: await parseJson<T>(response),
        headers: response.headers(),
    };
}

export async function apiPost<T>(
    request: APIRequestContext,
    url: string,
    data: unknown,
): Promise<ApiResponse<T>> {
    const response = await request.post(url, { data });
    return {
        status: response.status(),
        body: await parseJson<T>(response),
        headers: response.headers(),
    };
}

export async function apiPut<T>(
    request: APIRequestContext,
    url: string,
    data: unknown,
): Promise<ApiResponse<T>> {
    const response = await request.put(url, { data });
    return {
        status: response.status(),
        body: await parseJson<T>(response),
        headers: response.headers(),
    };
}

export async function apiDelete(
    request: APIRequestContext,
    url: string,
): Promise<ApiEmptyResponse> {
    const response = await request.delete(url);
    return {
        status: response.status(),
        headers: response.headers(),
    };
}
```

### API Spec Example

**Exception**: API-only specs that do not use POM fixtures may import `test` and `expect` from `@playwright/test` directly, since they only need the built-in `request` fixture. This exception is documented here and in the Cursor AI rules.

```typescript
// tests/api/example-api.spec.ts
import { test, expect } from '@playwright/test';
import { apiGet } from '../../fixtures/api/api-request.helper';
import { UserResponseSchema, type UserResponse } from '../../fixtures/api/schemas/example.schema';

test.describe('User API', { tag: '@api' }, () => {
    test('GET /users/1 returns valid user', async ({ request }) => {
        const { status, body } = await apiGet<UserResponse>(request, '/api/users/1');

        await test.step('Status is 200', () => {
            expect(status).toBe(200);
        });

        await test.step('Response matches schema', () => {
            expect(UserResponseSchema.parse(body)).toBeTruthy();
        });

        await test.step('User has expected role', () => {
            expect(body.role).toBe('admin');
        });
    });
});
```

---

## 7. Test Data Strategy

### Three categories of test data

| Category               | Source            | Use case                                                           | Example                          |
| ---------------------- | ----------------- | ------------------------------------------------------------------ | -------------------------------- |
| **Seeded credentials** | `.env` / env vars | Auth setup, login specs that must succeed                          | `AUTH_USERNAME`, `AUTH_PASSWORD` |
| **Factory data**       | `@faker-js/faker` | Non-auth scenarios: creating articles, form fills, profile updates | `UserFactory.newProfile()`       |
| **Static edge cases**  | JSON files        | Negative tests, boundary values, data-driven scenarios             | `invalid-logins.json`            |

**Rule**: Never use Faker-generated credentials for login tests. Login specs that need valid credentials use env-backed seeded users. Faker factories generate data for scenarios where the test itself creates or provisions the data (e.g., filling a registration form, creating an article).

### Factories (dynamic, parallel-safe)

```typescript
// test-data/factories/user.factory.ts
import { faker } from '@faker-js/faker';

export class UserFactory {
    static newProfile() {
        return {
            displayName: faker.person.fullName(),
            bio: faker.lorem.sentence(),
            email: faker.internet.email(),
        };
    }
}

// test-data/factories/article.factory.ts
import { faker } from '@faker-js/faker';

export class ArticleFactory {
    static newArticle() {
        return {
            title: faker.lorem.sentence(),
            body: faker.lorem.paragraphs(2),
            tags: [faker.word.noun(), faker.word.noun()],
        };
    }
}
```

### Seeded credentials (for auth tests)

```typescript
// config/env.config.ts (excerpt)
export const envConfig = {
    // ...
    auth: {
        username: process.env.AUTH_USERNAME || '',
        password: process.env.AUTH_PASSWORD || '',
    },
};
```

### Static JSON (edge cases, negative tests)

```jsonc
// test-data/static/invalid-logins.json
[
    { "username": "", "password": "pass123", "reason": "empty username" },
    { "username": "user", "password": "", "reason": "empty password" },
    { "username": "a", "password": "b", "reason": "too short" },
]
```

---

## 8. Enums

```typescript
// enums/routes.enum.ts
export enum Routes {
    HOME = '/',
    LOGIN = '/login',
    DASHBOARD = '/dashboard',
    SETTINGS = '/settings',
}
```

```typescript
// enums/api-endpoints.enum.ts
export enum ApiEndpoints {
    USERS = '/api/users',
    ARTICLES = '/api/articles',
    AUTH_LOGIN = '/api/auth/login',
}
```

---

## 9. Environment Configuration

```typescript
// config/env.config.ts
import dotenv from 'dotenv';
import path from 'path';

const envFile = process.env.TEST_ENV ? `.env.${process.env.TEST_ENV}` : '.env';

dotenv.config({ path: path.resolve(__dirname, '..', envFile) });

export const envConfig = {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    apiURL: process.env.API_URL || 'http://localhost:3000/api',
    auth: {
        username: process.env.AUTH_USERNAME || '',
        password: process.env.AUTH_PASSWORD || '',
    },
    environment: process.env.TEST_ENV || 'local',
};
```

---

## 10. Network Mocking

```typescript
// helpers/network.helper.ts
import { Page } from '@playwright/test';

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
```

---

## 11. Docker Environment

Tests run inside Playwright's official Docker image for consistent, reproducible results across local machines and CI. No browser installation is needed on the host.

### Dockerfile

```dockerfile
# Dockerfile
FROM mcr.microsoft.com/playwright:v1.58.2-noble

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Browsers are pre-installed in the base image.
# Pin the Playwright npm package version to match the image tag.
```

**Critical**: The Playwright npm package version in `package.json` must match the Docker image tag. If the image is `v1.58.2-noble`, the package must be `@playwright/test@1.58.2`. A version mismatch causes "browser not found" errors.

### docker-compose.yml

```yaml
# docker-compose.yml
services:
    playwright:
        build: .
        init: true # avoids zombie processes (PID 1 handling)
        ipc: host # required for Chromium to avoid OOM crashes
        environment:
            - CI=true
            - TEST_ENV=${TEST_ENV:-local}
            - PERCY_TOKEN=${PERCY_TOKEN:-}
        volumes:
            - ./playwright-report:/app/playwright-report
            - ./test-results:/app/test-results
        command: npx playwright test
```

### Running Tests Locally via Docker

```bash
# Run all tests
docker compose up --build --abort-on-container-exit

# Run smoke tests only
docker compose run --rm playwright npx playwright test --tag @smoke

# Run against staging
TEST_ENV=staging docker compose up --build --abort-on-container-exit

# Run Percy visual tests
PERCY_TOKEN=your_token docker compose run --rm playwright \
    npx percy exec -- npx playwright test --tag @visual

# Interactive shell for debugging
docker compose run --rm playwright /bin/bash
```

### npm Scripts (Docker)

```json
{
    "docker:test": "docker compose up --build --abort-on-container-exit",
    "docker:test:smoke": "docker compose run --rm playwright npx playwright test --tag @smoke",
    "docker:shell": "docker compose run --rm playwright /bin/bash"
}
```

### .dockerignore

```
node_modules/
playwright-report/
test-results/
playwright/.auth/
.env
.env.*
!.env.example
.git/
```

### Key Docker Decisions

| Concern         | Decision                                    | Rationale                                                |
| --------------- | ------------------------------------------- | -------------------------------------------------------- |
| Base image      | `mcr.microsoft.com/playwright:vX.Y.Z-noble` | Official image, browsers pre-installed, Ubuntu 24.04 LTS |
| `--init`        | `init: true` in compose                     | Proper PID 1 signal handling, prevents zombie processes  |
| `--ipc=host`    | `ipc: host` in compose                      | Chromium shared memory requirement; prevents OOM crashes |
| Volume mounts   | `playwright-report/`, `test-results/`       | Reports and traces persist on host after container exits |
| Version pinning | Image tag matches npm package version       | Prevents "browser not found" errors from version drift   |

---

## 12. Test Tagging Strategy

Tests are categorized using Playwright's `@tag` annotation system for selective execution across CI pipelines and local development.

### Tag Definitions

| Tag           | Purpose                                           | When to run                         |
| ------------- | ------------------------------------------------- | ----------------------------------- |
| `@smoke`      | Critical happy-path tests that must always pass   | Every PR commit, every deployment   |
| `@regression` | Full coverage including edge cases                | Nightly scheduled run               |
| `@critical`   | Business-critical flows (checkout, payment, auth) | Every PR + nightly                  |
| `@slow`       | Tests known to take >30 seconds                   | Nightly only, excluded from PR runs |
| `@visual`     | Visual regression screenshot comparisons          | Nightly or on-demand                |
| `@a11y`       | Accessibility compliance checks                   | Nightly or on-demand                |
| `@api`        | API-only tests (no browser needed)                | Every PR commit                     |

### Applying Tags

```typescript
// Tag via test options (preferred)
test('should complete checkout', { tag: '@critical' }, async ({ page }) => {
    // ...
});

// Multiple tags
test('should render dashboard', { tag: ['@smoke', '@visual'] }, async ({ page }) => {
    // ...
});

// Tag an entire describe block
test.describe('Payment Flow', { tag: '@critical' }, () => {
    test('should process credit card', async ({ page }) => {
        /* ... */
    });
    test('should handle declined card', async ({ page }) => {
        /* ... */
    });
});
```

### Filtering by Tag

```bash
# Run smoke tests only
npx playwright test --tag @smoke

# Run everything except slow tests
npx playwright test --tag "not @slow"

# Run critical smoke tests (AND logic)
npx playwright test --tag "@critical and @smoke"

# Run smoke or API tests (OR logic)
npx playwright test --tag "@smoke or @api"
```

### CI Tag Strategy

| Trigger          | Tags run                                       | Rationale                       |
| ---------------- | ---------------------------------------------- | ------------------------------- |
| PR commit        | `@smoke`, `@critical`, `@api`                  | Fast feedback, <5 min           |
| Merge to main    | `@smoke`, `@critical`, `@regression`, `@api`   | Full coverage                   |
| Nightly schedule | All tags including `@slow`, `@visual`, `@a11y` | Comprehensive, no time pressure |

**Rule**: Every test must have at least one tag. Untagged tests are treated as `@regression` by default.

### Flaky Test Management and Test Annotations

Playwright provides annotations to manage test lifecycle without deleting or commenting out tests:

```typescript
// Known broken test -- tracked, not silently skipped
test.fixme('should render chart after data refresh', async ({ page }) => {
    // TODO: Blocked by issue #1234 -- chart component race condition
});

// Known slow test -- timeout tripled automatically
test('should export 10k rows', { tag: '@slow' }, async ({ page }) => {
    test.slow(); // triples the test timeout
    // ...
});

// Serial tests -- when order matters (use sparingly)
test.describe('Multi-step wizard', () => {
    test.describe.configure({ mode: 'serial' }); // applies to this describe block only
    test('step 1: fill personal info', async ({ page }) => {
        /* ... */
    });
    test('step 2: payment details', async ({ page }) => {
        /* ... */
    });
    test('step 3: confirmation', async ({ page }) => {
        /* ... */
    });
});
```

**Rules**:

- Prefer `test.fixme()` over `test.skip()` -- fixme is explicitly tracked and shows in reports as "to be fixed"
- Use `test.slow()` instead of `test.setTimeout()` unless the specific timeout value matters
- Use `test.describe.configure({ mode: 'serial' })` only when tests genuinely depend on shared state from prior steps
- On CI, configure `retries: 2` to handle transient failures; tests that fail on all retries are genuine regressions
- Never use `test.skip()` without a tracking issue (ESLint rule will flag it)

---

## 13. Visual Regression Testing (Percy)

Uses [Percy](https://percy.io) (BrowserStack) for cloud-based visual regression testing. Percy manages baselines, cross-browser rendering, and visual diffs in a dedicated dashboard -- eliminating platform-specific snapshot inconsistencies that arise with local screenshot comparison.

### Why Percy over `toHaveScreenshot()`

| Concern                 | `toHaveScreenshot()`                     | Percy                                          |
| ----------------------- | ---------------------------------------- | ---------------------------------------------- |
| Baseline storage        | Committed to repo (platform/OS-specific) | Cloud-managed, single source of truth          |
| Cross-browser rendering | Must run locally on each browser         | Percy renders on multiple browsers server-side |
| Review workflow         | Manual diff in file explorer             | Visual review dashboard with approve/reject    |
| CI consistency          | Flaky across OS/GPU differences          | Deterministic cloud rendering                  |
| Team collaboration      | Git conflicts on snapshot updates        | Web-based approval workflow                    |

### Setup

```bash
npm install --save-dev @percy/cli @percy/playwright
```

Set the Percy token as an environment variable (never commit this):

```bash
# .env (local) -- gitignored
PERCY_TOKEN=your_percy_token_here

# CI -- set as a repository secret
```

Add to `.env.example`:

```
PERCY_TOKEN=                     # Percy visual testing token (get from percy.io)
```

### Writing Visual Tests

```typescript
// tests/visual/dashboard.visual.spec.ts
import { test } from '../../fixtures/base.fixture';
import percySnapshot from '@percy/playwright';

test.describe('Dashboard Visual Tests', { tag: '@visual' }, () => {
    test('dashboard renders correctly', async ({ page }) => {
        await page.goto('/dashboard');

        // Full page snapshot -- Percy handles cross-browser rendering
        await percySnapshot(page, 'Dashboard - Full Page', {
            fullPage: true,
        });
    });

    test('dashboard with dynamic content masked', async ({ page }) => {
        await page.goto('/dashboard');

        // Hide dynamic content before snapshot
        await percySnapshot(page, 'Dashboard - Stable Content', {
            percyCSS: `
                [data-testid="timestamp"] { visibility: hidden; }
                [data-testid="user-avatar"] { visibility: hidden; }
            `,
        });
    });

    test('responsive layout', async ({ page }) => {
        await page.goto('/dashboard');

        // Percy renders at multiple widths automatically
        await percySnapshot(page, 'Dashboard - Responsive', {
            widths: [375, 768, 1280],
        });
    });
});
```

### Percy Snapshot Options

| Option                  | Type       | Purpose                                                             |
| ----------------------- | ---------- | ------------------------------------------------------------------- |
| `fullPage`              | `boolean`  | Capture entire scrollable page                                      |
| `percyCSS`              | `string`   | Inject CSS to hide/stabilize dynamic content                        |
| `widths`                | `number[]` | Viewport widths for responsive snapshots                            |
| `ignoreRegionSelectors` | `string[]` | CSS selectors for regions to ignore in diff                         |
| `customIgnoreRegions`   | `object[]` | Coordinate-based regions to ignore (`{ top, right, bottom, left }`) |

### Running Visual Tests

```bash
# Local -- runs Playwright tests through Percy CLI
npx percy exec -- npx playwright test --tag @visual

# Only visual tests, specific project
npx percy exec -- npx playwright test --tag @visual --project=chromium
```

### npm Scripts

- `npm run test:visual` -- runs visual tests through Percy CLI (requires `PERCY_TOKEN`)
- `npm run test:visual:local` -- runs visual tests without Percy (snapshots skipped gracefully when `PERCY_TOKEN` is unset), useful for verifying test logic without consuming Percy quota

See Section 16 for the complete npm scripts reference.

### CI Integration

Percy runs are triggered in the CI pipeline. Add `PERCY_TOKEN` as a Jenkins credential (secret text):

```groovy
// In Jenkinsfile (nightly stage)
stage('Percy Visual Tests') {
    when { triggeredBy 'TimerTrigger' }
    environment { PERCY_TOKEN = credentials('percy-token') }
    steps {
        sh 'npx percy exec -- npx playwright test --tag @visual --project=chromium'
    }
}
```

### Baseline Management

- Percy automatically selects the base build for comparison (previous build on the same branch)
- First run on a new branch uses the base branch (e.g., `main`) as the comparison baseline
- Visual diffs appear in the Percy dashboard for team review
- Approved changes become the new baseline
- No snapshot files committed to the repository

---

## 14. Accessibility Testing

Uses `@axe-core/playwright` for WCAG compliance checks and Playwright's native ARIA snapshot assertions.

### Setup

```bash
npm install --save-dev @axe-core/playwright
```

### Writing A11y Tests

```typescript
// tests/a11y/home.a11y.spec.ts
import { test, expect } from '../../fixtures/base.fixture';
import AxeBuilder from '@axe-core/playwright';

test('home page passes WCAG checks', { tag: '@a11y' }, async ({ page }) => {
    await page.goto('/');

    const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa']) // WCAG 2.x Level A and AA
        .analyze();

    expect(results.violations).toEqual([]);
});

// Scoped check for a specific component
test('login form is accessible', { tag: '@a11y' }, async ({ page }) => {
    await page.goto('/login');

    const results = await new AxeBuilder({ page })
        .include('#login-form') // scope to specific element
        .analyze();

    expect(results.violations).toEqual([]);
});
```

### ARIA Snapshot Assertions

```typescript
// Verify the accessibility tree structure
await expect(page.getByRole('navigation')).toMatchAriaSnapshot(`
    - navigation:
      - link "Home"
      - link "Dashboard"
      - link "Settings"
`);
```

---

## 15. Timeout Strategy

Explicit timeout configuration prevents flaky tests from hanging and gives clear failure signals.

### Timeout Hierarchy

| Timeout            | Default      | Config key              | Purpose                                          |
| ------------------ | ------------ | ----------------------- | ------------------------------------------------ |
| Test timeout       | 30s          | `timeout`               | Max time for entire test function + fixtures     |
| Expect timeout     | 5s           | `expect.timeout`        | Max time for `expect()` auto-retrying assertions |
| Action timeout     | 0 (no limit) | `use.actionTimeout`     | Max time for `click()`, `fill()`, etc.           |
| Navigation timeout | 0 (no limit) | `use.navigationTimeout` | Max time for `goto()`, `waitForURL()`            |

### Recommended Configuration

```typescript
// playwright.config.ts
export default defineConfig({
    timeout: 60_000, // 60s per test (generous for E2E)
    expect: {
        timeout: 10_000, // 10s for assertions to resolve
    },
    use: {
        actionTimeout: 15_000, // 15s for clicks, fills, etc.
        navigationTimeout: 30_000, // 30s for page navigations
    },
});
```

### Per-Test Overrides

```typescript
// For a known slow test
test('should process large file upload', { tag: '@slow' }, async ({ page }) => {
    test.setTimeout(120_000); // 2 minutes for this test only
    // ...
});

// Slow assertion
await expect(page.getByText('Processing complete')).toBeVisible({ timeout: 30_000 }); // 30s for this assertion only
```

---

## 16. Multi-Environment Support

The framework supports running against different environments (dev, QA, staging, production) without code changes.

### Environment Files

```
.env.example         -- committed template
.env                 -- local default (gitignored)
.env.dev             -- development environment (gitignored)
.env.staging         -- staging environment (gitignored)
.env.production      -- production environment (gitignored)
```

### Environment-Aware Config

The `config/env.config.ts` module (see Section 9) automatically loads the correct `.env.{env}` file based on the `TEST_ENV` variable. No code changes are needed to switch environments.

### Running Against Different Environments

```bash
# Local (default)
npx playwright test

# Staging
TEST_ENV=staging npx playwright test

# Production (smoke only)
TEST_ENV=production npx playwright test --tag @smoke
```

### npm Scripts (complete reference)

```json
{
    "test": "npx playwright test",
    "test:smoke": "npx playwright test --tag @smoke",
    "test:dev": "TEST_ENV=dev npx playwright test",
    "test:staging": "TEST_ENV=staging npx playwright test",
    "test:prod": "TEST_ENV=production npx playwright test --tag @smoke",
    "test:visual": "percy exec -- npx playwright test --tag @visual",
    "test:visual:local": "npx playwright test --tag @visual",
    "docker:test": "docker compose up --build --abort-on-container-exit",
    "docker:test:smoke": "docker compose run --rm playwright npx playwright test --tag @smoke",
    "docker:shell": "docker compose run --rm playwright /bin/bash",
    "lint": "eslint .",
    "lint:fix": "eslint . --fix",
    "format": "prettier --write ."
}
```

---

## 17. Reporting Strategy

Multiple reporters serve different audiences and CI tools.

### Reporter Matrix

| Reporter | Audience               | When            | Config                                      |
| -------- | ---------------------- | --------------- | ------------------------------------------- |
| `list`   | Developer (local)      | Local runs      | Default locally                             |
| `html`   | Developer + QA         | Always          | Always enabled                              |
| `dot`    | CI logs                | CI runs         | CI only (compact output)                    |
| `junit`  | Jenkins                | CI runs         | CI only (Jenkins parses JUnit XML natively) |
| `json`   | Dashboards / analytics | Post-processing | Optional                                    |

### Configuration

```typescript
// playwright.config.ts
reporter: process.env.CI
    ? [
        ['dot'],
        ['html', { open: 'never' }],
        ['json', { outputFile: 'test-results/results.json' }],
        ['junit', { outputFile: 'test-results/junit-results.xml' }],
      ]
    : [
        ['list'],
        ['html', { open: 'on-failure' }],
      ],
```

### Extending with Allure (optional)

For teams needing execution history and trend tracking:

```bash
npm install --save-dev allure-playwright
```

```typescript
// add to reporter array
['allure-playwright', { resultsDir: 'allure-results' }];
```

```bash
# Generate and serve Allure report
npx allure generate allure-results -o allure-report --clean
npx allure open allure-report
```

---

## 18. Code Quality

| Tool                   | Purpose                                                    | Trigger                       |
| ---------------------- | ---------------------------------------------------------- | ----------------------------- |
| ESLint 9 (flat config) | Static analysis: TS rules, Playwright rules, Prettier      | `npm run lint` + pre-commit   |
| Prettier               | Formatting: single quotes, 4-space indent, trailing commas | `npm run format` + pre-commit |
| Husky                  | Git hooks management                                       | On `git commit`               |
| lint-staged            | Run linters on staged files only                           | Called by Husky pre-commit    |
| TypeScript strict mode | Compile-time type safety                                   | `tsc --noEmit`                |

### Critical ESLint Rules

- `@typescript-eslint/no-explicit-any` -- no `any` type
- `@typescript-eslint/no-floating-promises` -- all promises must be awaited
- `@typescript-eslint/explicit-function-return-type` -- all functions declare return type
- `playwright/missing-playwright-await` -- no missing awaits on Playwright actions
- `playwright/no-page-pause` -- no `page.pause()` in committed code
- `playwright/no-skipped-test` -- no `.skip` in committed code
- `no-console` -- no `console.log` in committed code

---

## 19. CI/CD (Jenkins + Docker)

The Jenkins pipeline runs tests inside the Playwright Docker image. Bitbucket webhooks trigger PR and push builds; a Jenkins cron trigger handles nightly runs.

```groovy
// Jenkinsfile
pipeline {
    agent {
        docker {
            image 'mcr.microsoft.com/playwright:v1.58.2-noble'
            args '--init --ipc=host'
        }
    }

    environment {
        CI          = 'true'
        TEST_ENV    = 'staging'
    }

    triggers {
        cron('H 2 * * *')  // Nightly at ~2am
    }

    stages {
        stage('Install') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Lint & Typecheck') {
            steps {
                sh 'npm run lint && npx tsc --noEmit'
            }
        }

        stage('PR Tests') {
            when { changeRequest() }
            steps {
                sh 'npx playwright test --project=chromium --project=chromium-no-auth --tag "@smoke or @critical or @api"'
            }
        }

        stage('Regression Tests') {
            when {
                allOf {
                    branch 'main'
                    not { triggeredBy 'TimerTrigger' }
                }
            }
            steps {
                sh 'npx playwright test --project=chromium --project=chromium-no-auth --tag "not @slow"'
            }
        }

        stage('Nightly Tests') {
            when { triggeredBy 'TimerTrigger' }
            steps {
                sh 'npx playwright test --project=chromium --project=chromium-no-auth --tag "not @visual"'
            }
        }

        stage('Percy Visual Tests') {
            when { triggeredBy 'TimerTrigger' }
            environment {
                PERCY_TOKEN = credentials('percy-token')
            }
            steps {
                sh 'npx percy exec -- npx playwright test --tag @visual --project=chromium'
            }
        }
    }

    post {
        always {
            junit 'test-results/junit-results.xml'
            archiveArtifacts artifacts: 'playwright-report/**', allowEmptyArchive: true
            archiveArtifacts artifacts: 'test-results/**', allowEmptyArchive: true
            publishHTML(target: [
                reportName: 'Playwright Report',
                reportDir: 'playwright-report',
                reportFiles: 'index.html',
                keepAll: true,
                alwaysLinkToLastBuild: true,
            ])
        }
    }
}
```

**Key points**:

- Pipeline runs inside the Playwright Docker image -- browsers are pre-installed, no `npx playwright install` needed
- `--init --ipc=host` flags passed to Docker for stability
- `when { changeRequest() }` triggers on Bitbucket pull requests
- `when { triggeredBy 'TimerTrigger' }` gates nightly-only stages
- `junit` post step parses the JUnit XML report natively in Jenkins
- `publishHTML` makes the Playwright HTML report browsable in the Jenkins UI
- `PERCY_TOKEN` stored as a Jenkins credential (type: secret text, ID: `percy-token`)

### Jenkins Plugins Required

| Plugin                  | Purpose                                    |
| ----------------------- | ------------------------------------------ |
| Docker Pipeline         | Run stages inside Docker containers        |
| Bitbucket Branch Source | Discover branches and PRs from Bitbucket   |
| HTML Publisher          | Serve Playwright HTML report in Jenkins UI |
| JUnit                   | Parse test results XML                     |

---

## 20. Playwright Configuration Highlights

```typescript
// playwright.config.ts (key sections)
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
        // Auth setup
        { name: 'setup', testMatch: /.*\.setup\.ts/ },
        // Authenticated tests
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome'],
                storageState: 'playwright/.auth/user.json',
            },
            dependencies: ['setup'],
            testIgnore: /.*\/auth\/.*/,
        },
        // Unauthenticated tests (login/signup)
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
```

---

## 21. Cursor AI Rules

The `.cursor/rules/` directory contains an orchestrator and focused skill files that guide AI code generation.

### Orchestrator Constitution (MUST / SHOULD / WON'T)

**MUST**:

- Import `test` and `expect` from `fixtures/base.fixture.ts` for UI/E2E specs
- Exception: API-only specs may import from `@playwright/test` directly (document this when done)
- Follow Page -> Flow -> Spec layering (no assertions in pages or flows)
- Use user-facing locators (`getByRole` first)
- Use web-first assertions only
- Use `async` return types on all Playwright interaction methods
- Validate API responses with Zod schemas
- Use seeded env credentials for auth tests, Faker for non-auth data creation
- Tag every test with at least one tag (`@smoke`, `@regression`, `@critical`, `@api`, etc.)

**SHOULD**:

- Use `test.step()` for logical grouping
- Use Faker factories for non-auth test data
- Use enums for routes, endpoints, and constants
- Name flow methods as actions (`loginAs`, `attemptLogin`, `goToHome`), never as assertions (`verifyX`, `assertX`)
- Use `test.slow()` for known slow tests instead of removing the timeout
- Use `test.fixme()` for known broken tests instead of `test.skip()`
- Use `percyCSS` to hide dynamic content in Percy snapshots (timestamps, avatars)
- Run visual tests through `percy exec` CLI wrapper

**WON'T**:

- Use XPath selectors (absolute ban)
- Use CSS class/ID selectors without a justification comment
- Use `page.waitForTimeout()` (hard waits)
- Use `any` type
- Use `page.pause()` in committed code
- Put assertions (`expect()`) in page objects or flows
- Put direct DOM interactions (`page.locator()`, `page.getByRole()`) in spec files
- Use Faker-generated credentials for login/auth tests
- Use `test.skip()` -- use `test.fixme()` instead (ESLint enforced)

---

## 22. Naming Conventions

| Artifact         | Pattern                 | Example                    |
| ---------------- | ----------------------- | -------------------------- |
| Page class       | `{Name}Page`            | `LoginPage`, `HomePage`    |
| Page file        | `{name}.page.ts`        | `login.page.ts`            |
| Component class  | `{Name}Component`       | `NavbarComponent`          |
| Component file   | `{name}.component.ts`   | `navbar.component.ts`      |
| Flow class       | `{Name}Flow`            | `AuthFlow`, `CheckoutFlow` |
| Flow file        | `{name}.flow.ts`        | `auth.flow.ts`             |
| Spec file        | `{name}.spec.ts`        | `login.spec.ts`            |
| Visual spec file | `{name}.visual.spec.ts` | `dashboard.visual.spec.ts` |
| A11y spec file   | `{name}.a11y.spec.ts`   | `home.a11y.spec.ts`        |
| Factory class    | `{Name}Factory`         | `UserFactory`              |
| Factory file     | `{name}.factory.ts`     | `user.factory.ts`          |
| Enum             | `PascalCase`            | `Routes`, `ApiEndpoints`   |
| Schema           | `{Name}Schema`          | `UserResponseSchema`       |
| Fixture key      | `camelCase`             | `loginPage`, `authFlow`    |

---

## 23. Folder Structure (complete)

```
playwright-web/
├── .cursor/rules/              -- AI development rules
├── Jenkinsfile                 -- CI pipeline definition
├── config/
│   └── env.config.ts           -- Environment configuration
├── enums/
│   ├── routes.enum.ts
│   ├── user-roles.enum.ts
│   └── api-endpoints.enum.ts
├── fixtures/
│   ├── base.fixture.ts         -- All Page + Flow fixtures, re-exports test/expect
│   └── api/
│       ├── api-request.helper.ts
│       └── schemas/
│           └── example.schema.ts
├── flows/
│   ├── auth.flow.ts
│   └── navigation.flow.ts
├── helpers/
│   └── network.helper.ts
├── pages/
│   ├── components/
│   │   └── navbar.component.ts
│   ├── home.page.ts
│   └── login.page.ts
├── test-data/
│   ├── factories/
│   │   ├── user.factory.ts
│   │   └── article.factory.ts
│   └── static/
│       └── invalid-logins.json
├── tests/
│   ├── auth.setup.ts
│   ├── auth/
│   │   └── login.spec.ts
│   ├── home/
│   │   └── home.spec.ts
│   ├── api/
│   │   └── example-api.spec.ts
│   ├── visual/
│   │   └── dashboard.visual.spec.ts   -- visual regression tests (@visual)
│   └── a11y/
│       └── home.a11y.spec.ts          -- accessibility tests (@a11y)
├── playwright/.auth/           -- gitignored auth state
├── .husky/pre-commit
├── playwright.config.ts
├── tsconfig.json
├── eslint.config.mts
├── .prettierrc
├── .env.example                -- committed template
├── .env.dev                    -- dev environment (gitignored)
├── .env.staging                -- staging environment (gitignored)
├── .env.production             -- production environment (gitignored)
├── .gitignore
├── .dockerignore
├── Dockerfile
├── docker-compose.yml
├── package.json
├── project.md                  -- This document
└── README.md
```

---

## 24. Decision Log

| Decision            | Choice                                         | Rationale                                                                  |
| ------------------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| Test architecture   | Page -> Flow -> Spec                           | Clean separation: DOM, business logic, and assertions each have one home   |
| Auth pattern        | Setup project + storageState                   | Playwright's official recommended approach                                 |
| DI mechanism        | Playwright custom fixtures                     | Built-in, no external DI library needed                                    |
| API validation      | Zod + z.infer                                  | Single source of truth for runtime validation and TypeScript types         |
| Test data           | Faker factories + static JSON                  | Parallel-safe dynamic data + deterministic edge cases                      |
| Locator strategy    | User-facing attributes                         | Playwright best practice: resilient to DOM changes                         |
| Config awareness    | CI env variable checks                         | Different behavior for local dev vs CI (retries, workers, reporters)       |
| Code quality        | ESLint + Prettier + Husky                      | Automated enforcement, no manual review for style                          |
| AI guidance         | Cursor rules (.mdc files)                      | AI-generated code follows same conventions as human code                   |
| Test tagging        | `@tag` annotations                             | Selective CI execution: smoke on PR, full regression nightly               |
| Visual regression   | Percy (`@percy/playwright`)                    | Cloud-managed baselines, cross-browser rendering, team review dashboard    |
| Accessibility       | `@axe-core/playwright` + ARIA snapshots        | WCAG compliance as part of automated pipeline                              |
| Timeouts            | Explicit hierarchy (test, expect, action, nav) | Prevents flaky hangs, gives clear failure signals                          |
| Multi-environment   | `TEST_ENV` variable + `.env.{env}` files       | Same codebase runs against dev, staging, prod                              |
| CI/CD               | Jenkins + Docker pipeline                      | Docker-based execution, Bitbucket webhook triggers, JUnit + HTML publisher |
| Reporting           | Multiple reporters (html, json, junit, dot)    | Different audiences: dev, Jenkins, dashboards                              |
| Flaky test handling | `retries` on CI + `test.fixme()`               | Retries catch transient failures; fixme marks known issues                 |
| Video recording     | `video: 'on-first-retry'`                      | Captures failures for debugging without perf overhead on passing tests     |
| Docker              | Official Playwright image + docker-compose     | Consistent browsers across local/CI, no host-level browser install         |

---

## 25. Implementation Plan -- Phase by Phase

### Phase Overview

```
Phase 1:  Foundation         ──▶  Skeleton compiles, Playwright runs
Phase 2:  Page Layer         ──▶  POM classes exist, locators verified
Phase 3:  Flow Layer         ──▶  Business workflows composed from pages
Phase 4:  Spec Layer         ──▶  Tests pass end-to-end through all 3 layers
Phase 5:  API & Schemas      ──▶  API helper + Zod validation working
Phase 6:  Percy/A11y         ──▶  Percy visual, a11y tests + tagging applied
Phase 7:  Quality Gates      ──▶  ESLint + Prettier + Husky enforcing standards
Phase 8:  CI/CD              ──▶  Jenkins pipeline green (tag-based, Docker)
Phase 9:  AI Rules           ──▶  Cursor rules guiding code generation
Phase 10: Documentation      ──▶  README complete, framework ready to hand off
```

---

### Phase 1: Foundation

**Goal**: Empty project compiles, Playwright can launch a browser, all folders exist.

**Deliverables**:

- `package.json` with all dependencies installed (including `@percy/cli`, `@percy/playwright`, `@axe-core/playwright`, `allure-playwright` optional)
- `tsconfig.json` (strict mode)
- `playwright.config.ts` (CI-aware, multi-browser, setup project, reporters, traces, video, timeouts)
- `config/env.config.ts` + `.env.example` (`.env` is local-only, never committed)
- `Dockerfile` + `docker-compose.yml` + `.dockerignore` (Playwright Docker environment)
- `.gitignore` (including `playwright/.auth/`, `node_modules/`, `playwright-report/`, `test-results/`, `.env*` except `.env.example`)
- Empty folder skeleton: `pages/`, `pages/components/`, `flows/`, `tests/`, `tests/visual/`, `tests/a11y/`, `fixtures/`, `fixtures/api/`, `fixtures/api/schemas/`, `enums/`, `test-data/`, `test-data/factories/`, `test-data/static/`, `helpers/`, `playwright/.auth/`

**Files created**:

```
package.json
tsconfig.json
playwright.config.ts
config/env.config.ts
.env.example             -- committed template with placeholder values
Dockerfile
docker-compose.yml
.dockerignore
.gitignore
```

`.env` is a **local-only** file derived from `.env.example`. It is listed in `.gitignore` and never committed. Each developer creates their own copy:

```bash
cp .env.example .env
# then fill in real values
```

**Optional bootstrap** (only when starting from a blank directory, skip in existing repos):

```bash
git init
```

**Verification**:

- [ ] `npm install` completes without errors
- [ ] `npx tsc --noEmit` passes (no type errors)
- [ ] `npx playwright test` runs (0 tests found, no crash)
- [ ] `docker compose up --build` runs successfully (browsers pre-installed in image)
- [ ] Playwright npm package version matches Docker image tag
- [ ] `.env` is in `.gitignore`

**Dependencies**: None (starting point)

---

### Phase 2: Page Layer

**Goal**: POM classes exist for all target pages and components. Locators follow the priority hierarchy. No assertions, no business logic.

**Deliverables**:

- `pages/login.page.ts` -- login form: username, password, submit, error message
- `pages/home.page.ts` -- home page: welcome heading, navigation elements
- `pages/components/navbar.component.ts` -- shared navbar: links, user menu
- `enums/routes.enum.ts` -- application routes
- `enums/user-roles.enum.ts` -- user roles
- `enums/api-endpoints.enum.ts` -- API endpoint paths

**Files created**:

```
pages/login.page.ts
pages/home.page.ts
pages/components/navbar.component.ts
enums/routes.enum.ts
enums/user-roles.enum.ts
enums/api-endpoints.enum.ts
```

**Verification**:

- [ ] `npx tsc --noEmit` passes
- [ ] Every page class uses only `getByRole` / `getByLabel` / `getByPlaceholder` / `getByText` / `getByTestId`
- [ ] No `expect()` calls in any page file
- [ ] No XPath, no CSS class selectors, no ID selectors
- [ ] Every public method has an explicit return type
- [ ] All locators are `readonly`

**Dependencies**: Phase 1

---

### Phase 3: Flow Layer

**Goal**: Business workflows exist that compose page actions. Flows receive pages via constructor injection and orchestrate multi-step operations.

**Deliverables**:

- `flows/auth.flow.ts` -- `loginAs()`, `attemptLogin()`, `logout()`
- `flows/navigation.flow.ts` -- `goToHome()`, `goToSettings()` (action-only; flows never assert)

**Files created**:

```
flows/auth.flow.ts
flows/navigation.flow.ts
```

**Verification**:

- [ ] `npx tsc --noEmit` passes
- [ ] Flows only call page methods -- no `page.locator()`, no `page.getByRole()` directly
- [ ] No `expect()` calls in any flow file
- [ ] Every method has explicit return type
- [ ] Flows accept pages via constructor, not via import of singletons

**Dependencies**: Phase 2

---

### Phase 4: Spec Layer + Fixtures

**Goal**: Custom fixtures wire pages and flows. Specs demonstrate the full Page -> Flow -> Spec pattern with `test.step()`, factories, and web-first assertions.

**Deliverables**:

- `fixtures/base.fixture.ts` -- registers all page + flow fixtures, re-exports `test` and `expect`
- `tests/auth.setup.ts` -- Playwright setup project for authentication
- `tests/auth/login.spec.ts` -- login scenarios using `authFlow`
- `tests/home/home.spec.ts` -- home page scenarios using `navigationFlow`
- `test-data/factories/user.factory.ts` -- Faker-based user profile data
- `test-data/factories/article.factory.ts` -- Faker-based article data
- `test-data/static/invalid-logins.json` -- edge-case login data

**Files created**:

```
fixtures/base.fixture.ts
tests/auth.setup.ts
tests/auth/login.spec.ts
tests/home/home.spec.ts
test-data/factories/user.factory.ts
test-data/factories/article.factory.ts
test-data/static/invalid-logins.json
```

**Verification**:

- [ ] `npx tsc --noEmit` passes
- [ ] All UI/E2E spec files import `test` and `expect` from `fixtures/base.fixture.ts`
- [ ] No UI/E2E spec imports from `@playwright/test` directly (exceptions: `auth.setup.ts` and API-only specs)
- [ ] Specs use flows for actions, not page methods directly (except accessing locators for assertions)
- [ ] All assertions are web-first (`await expect(locator).toBeVisible()`)
- [ ] `test.step()` used for logical grouping
- [ ] Login specs use `envConfig.auth` credentials, not Faker
- [ ] Negative login tests use static JSON data
- [ ] `npx playwright test --list` lists all tests without errors

**Dependencies**: Phase 3

---

### Phase 5: API Layer & Zod Schemas

**Goal**: Generic typed API helper works. Zod schemas validate responses at runtime. API specs demonstrate the full pattern.

**Deliverables**:

- `fixtures/api/api-request.helper.ts` -- typed methods: `apiGet<T>`, `apiPost<T>`, `apiPut<T>`, `apiDelete`
- `fixtures/api/schemas/example.schema.ts` -- Zod schema + `z.infer` type
- `tests/api/example-api.spec.ts` -- API test with schema validation
- `helpers/network.helper.ts` -- reusable `page.route()` mock utilities

**Files created**:

```
fixtures/api/api-request.helper.ts
fixtures/api/schemas/example.schema.ts
tests/api/example-api.spec.ts
helpers/network.helper.ts
```

**Verification**:

- [ ] `npx tsc --noEmit` passes
- [ ] API helper exports typed methods (`apiGet<T>`, `apiPost<T>`, `apiPut<T>`, `apiDelete`)
- [ ] Zod schema has matching `z.infer` type export
- [ ] API spec calls `schema.parse(body)` for runtime validation
- [ ] Network helper provides `mockApiRoute()` that uses `page.route()`
- [ ] `npx playwright test tests/api/ --list` lists API tests

**Dependencies**: Phase 4

---

### Phase 6: Visual (Percy), Accessibility & Advanced Test Patterns

**Goal**: Percy visual regression and accessibility test examples exist. Test tagging is applied across all specs. Flaky test patterns are demonstrated.

**Deliverables**:

- `tests/visual/dashboard.visual.spec.ts` -- Percy snapshot tests with `percyCSS` for dynamic content stabilization
- `tests/a11y/home.a11y.spec.ts` -- WCAG compliance checks with `@axe-core/playwright`
- All existing specs updated with `@tag` annotations
- Serial test example using `test.describe.configure({ mode: 'serial' })`
- npm scripts: `test:visual` (Percy), `test:visual:local` (without Percy)

**Files created**:

```
tests/visual/dashboard.visual.spec.ts
tests/a11y/home.a11y.spec.ts
```

**Verification**:

- [ ] `npx playwright test --tag @visual --list` lists visual tests
- [ ] `npx playwright test --tag @a11y --list` lists a11y tests
- [ ] Every test in the project has at least one tag
- [ ] `npx playwright test --tag @smoke --list` returns a subset of tests
- [ ] Visual test uses `percySnapshot()` with `percyCSS` for dynamic elements
- [ ] A11y test uses `AxeBuilder` with WCAG 2.x tag filtering
- [ ] `npx tsc --noEmit` passes

**Dependencies**: Phase 5

---

### Phase 7: Code Quality Gates

**Goal**: ESLint, Prettier, and Husky are configured. Pre-commit hook blocks bad code. All existing files pass linting.

**Deliverables**:

- `.prettierrc` -- formatting rules
- `eslint.config.mts` -- ESLint 9 flat config with TS + Playwright + Prettier rules
- `.husky/pre-commit` -- runs `lint-staged`
- `lint-staged` config in `package.json`
- npm scripts: `lint`, `lint:fix`, `format`, `test`, `test:smoke`, `test:dev`, `test:staging`, `test:prod`

Note: `git init` is an optional bootstrap step handled in Phase 1 (only for blank directories). This phase assumes a git repo already exists.

**Files created / modified**:

```
.prettierrc
eslint.config.mts
.husky/pre-commit
package.json (add lint-staged config + scripts)
```

**Verification**:

- [ ] `npm run lint` passes on all project files with zero errors
- [ ] `npm run format` exits cleanly
- [ ] `npx tsc --noEmit` still passes
- [ ] Create a deliberately bad file (missing await, using `any`), confirm `npm run lint` catches it
- [ ] `git commit` triggers lint-staged and blocks if linting fails

**Dependencies**: Phase 6 (all source files exist to lint)

---

### Phase 8: CI/CD Pipeline

**Goal**: Jenkins pipeline runs tests inside Docker on every push/PR. Reports and traces archived as build artifacts.

**Deliverables**:

- `Jenkinsfile` -- declarative pipeline with Docker agent

**Files created**:

```
Jenkinsfile
```

**Pipeline stages**:

1. Docker agent: `mcr.microsoft.com/playwright:v1.58.2-noble` with `--init --ipc=host`
2. Install: `npm ci` (browsers already in container image)
3. Lint & Typecheck: `npm run lint && npx tsc --noEmit` (fail fast)
4. Tag-based test execution:
    - PR (`changeRequest()`): `--tag "@smoke or @critical or @api"` (fast feedback)
    - Push to main: `--tag "not @slow"` (full regression minus slow)
    - Nightly (`TimerTrigger`): all tags (comprehensive) + Percy visual step
5. Post: `junit` XML parsing, `archiveArtifacts`, `publishHTML` report

**Verification**:

- [ ] Jenkinsfile syntax valid (`declarative-linter` or replay in Jenkins)
- [ ] Three triggers: Bitbucket webhook (PR + push), Jenkins cron (nightly)
- [ ] Lint + typecheck stage runs before test stages (fail fast)
- [ ] `when` conditions correctly gate PR / push / nightly stages
- [ ] Percy visual stage has `PERCY_TOKEN` from Jenkins credentials
- [ ] `post { always }` archives reports and parses JUnit XML
- [ ] `TEST_ENV` environment variable set
- [ ] Docker image tag matches Playwright npm package version
- [ ] `--init` and `--ipc=host` set in Docker args

**Dependencies**: Phase 7

---

### Phase 9: Cursor AI Rules

**Goal**: AI agents generating code in this project follow the same Page -> Flow -> Spec conventions, locator priorities, and WON'T rules.

**Deliverables**:

- `.cursor/rules/orchestrator.mdc` -- master rules: MUST/SHOULD/WON'T, workflow, skills index
- `.cursor/rules/selectors.mdc` -- locator priority, forbidden patterns, examples
- `.cursor/rules/page-objects.mdc` -- POM structure, readonly locators, no assertions
- `.cursor/rules/fixtures.mdc` -- fixture creation, base.fixture.ts registration
- `.cursor/rules/test-standards.mdc` -- Page -> Flow -> Spec, imports, test.step, assertions, tagging requirements
- `.cursor/rules/api-testing.mdc` -- apiRequest helper, Zod schemas, z.infer
- `.cursor/rules/data-strategy.mdc` -- factories vs static, Faker usage, no hardcoded strings
- `.cursor/rules/visual-testing.mdc` -- Percy setup, `percySnapshot` usage, `percyCSS`, snapshot naming, running via `percy exec`
- `.cursor/rules/accessibility.mdc` -- `@axe-core/playwright`, AxeBuilder API, WCAG tags, ARIA snapshots, scoped checks
- `.cursor/rules/timeouts-retries.mdc` -- timeout hierarchy, `test.slow()`, `test.fixme()`, retry strategy, `test.describe.configure({ mode: 'serial' })`

**Files created**:

```
.cursor/rules/orchestrator.mdc
.cursor/rules/selectors.mdc
.cursor/rules/page-objects.mdc
.cursor/rules/fixtures.mdc
.cursor/rules/test-standards.mdc
.cursor/rules/api-testing.mdc
.cursor/rules/data-strategy.mdc
.cursor/rules/visual-testing.mdc
.cursor/rules/accessibility.mdc
.cursor/rules/timeouts-retries.mdc
```

**Verification**:

- [ ] Orchestrator references all 9 skill files with correct glob patterns
- [ ] Each skill file has: rule statement, rationale, correct examples, incorrect examples
- [ ] MUST/SHOULD/WON'T tiers are consistent across orchestrator and skills
- [ ] Page -> Flow -> Spec layering is documented in `test-standards.mdc`
- [ ] "No assertions in pages/flows" rule appears in both `page-objects.mdc` and `test-standards.mdc`

**Dependencies**: Phase 8 (all framework patterns are finalized)

---

### Phase 10: Documentation

**Goal**: README.md provides everything needed for a new team member or AI agent to understand, set up, and extend the framework.

**Deliverables**:

- `README.md` -- complete documentation

**README sections**:

1. Project overview (what this is, what it tests)
2. Architecture diagram (Page -> Flow -> Spec)
3. Quick start (clone, install, configure .env, run tests)
4. Docker setup (docker compose up, Docker scripts, version pinning)
5. Folder structure with descriptions
6. How to add a new page object
7. How to add a new flow
8. How to add a new spec
9. How to add a new API schema
10. Test tagging guide (how to tag, how to filter, CI strategy)
11. Visual regression and accessibility testing guide
12. Multi-environment setup (TEST_ENV usage, .env files)
13. npm scripts reference (including Docker scripts)
14. CI/CD information (Docker container, tag-based execution, nightly)
15. Code quality (linting, formatting, pre-commit hooks)
16. Naming conventions reference

**Files created**:

```
README.md
```

**Verification**:

- [ ] Quick start instructions work from a clean clone
- [ ] "How to add" guides are step-by-step with code snippets
- [ ] All npm scripts listed with descriptions
- [ ] Architecture diagram renders correctly in Bitbucket/IDE markdown preview

**Dependencies**: Phase 9 (everything is complete)

---

### Phase Dependency Diagram

```
Phase 1:  Foundation
    │
    ▼
Phase 2:  Page Layer
    │
    ▼
Phase 3:  Flow Layer
    │
    ▼
Phase 4:  Spec Layer + Fixtures
    │
    ▼
Phase 5:  API Layer + Zod
    │
    ▼
Phase 6:  Percy, A11y & Advanced Patterns
    │
    ▼
Phase 7:  Code Quality Gates
    │
    ▼
Phase 8:  CI/CD (Jenkins)
    │
    ▼
Phase 9:  Cursor AI Rules
    │
    ▼
Phase 10: Documentation
```

---

### Phase Completion Checklist

| Phase                | Deliverable Summary                    | Verification Command                                  |
| -------------------- | -------------------------------------- | ----------------------------------------------------- |
| 1 - Foundation       | Project compiles, Playwright launches  | `npx tsc --noEmit && npx playwright test`             |
| 2 - Page Layer       | POM classes with locators              | `npx tsc --noEmit` + manual review                    |
| 3 - Flow Layer       | Business workflows composed from pages | `npx tsc --noEmit` + manual review                    |
| 4 - Specs + Fixtures | Full Page->Flow->Spec chain wired      | `npx playwright test --list`                          |
| 5 - API + Zod        | API helper + schema validation         | `npx playwright test tests/api/ --list`               |
| 6 - Percy/A11y       | Percy visual, accessibility, tagging   | `npx percy exec -- npx playwright test --tag @visual` |
| 7 - Quality Gates    | Linting + formatting enforced          | `npm run lint && npm run format`                      |
| 8 - CI/CD            | Jenkins pipeline (tag-based, Docker)   | Push to Bitbucket, verify green in Jenkins            |
| 9 - AI Rules         | Cursor rules complete                  | Manual review of `.cursor/rules/`                     |
| 10 - Documentation   | README complete                        | Fresh clone + follow quick start                      |

---

### Estimated Effort

| Phase                     | Files         | Estimated Time |
| ------------------------- | ------------- | -------------- |
| Phase 1: Foundation       | 9             | 20 min         |
| Phase 2: Page Layer       | 6             | 15 min         |
| Phase 3: Flow Layer       | 2             | 10 min         |
| Phase 4: Specs + Fixtures | 7             | 20 min         |
| Phase 5: API + Zod        | 4             | 15 min         |
| Phase 6: Percy/A11y       | 2 + updates   | 15 min         |
| Phase 7: Quality Gates    | 4             | 15 min         |
| Phase 8: CI/CD            | 1             | 5 min          |
| Phase 9: AI Rules         | 10            | 25 min         |
| Phase 10: Documentation   | 1             | 15 min         |
| **Total**                 | **46+ files** | **~3 hours**   |
