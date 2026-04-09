# Playwright Web Automation Framework

An AI-assisted, production-ready Playwright test automation framework using TypeScript. Built on Playwright's official best practices and structured around a strict **Page → Flow → Spec** layered architecture.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     SPEC (tests/)                       │
│  Test scenarios. Uses flows for actions. Owns all       │
│  assertions. Organized by feature area.                 │
├─────────────────────────────────────────────────────────┤
│                     FLOW (flows/)                       │
│  Business workflows. Orchestrates multiple page         │
│  actions into meaningful operations.                    │
├─────────────────────────────────────────────────────────┤
│                     PAGE (pages/)                       │
│  DOM representation. Owns locators and atomic           │
│  single-page actions. No business logic.                │
├─────────────────────────────────────────────────────────┤
│                   BROWSER DOM                           │
└─────────────────────────────────────────────────────────┘
```

| Layer | Responsibility | Changes when |
|---|---|---|
| **Page** | Locators + atomic DOM actions | UI markup changes |
| **Flow** | Multi-step business workflows | Business logic changes |
| **Spec** | Test scenarios + all assertions | Requirements change |

## Quick Start

### Prerequisites

- Node.js 22+ LTS
- npm 9+
- Docker (optional, for containerized runs)

### Setup

```bash
# Clone the repository
git clone <repo-url>
cd playwright-web

# Install dependencies
npm install

# Install Playwright browsers
npx playwright install

# Create local environment file
cp .env.example .env
# Edit .env with your values
```

### Run Tests

```bash
# Run all tests
npm test

# Run smoke tests only
npm run test:smoke

# Run against staging
npm run test:staging

# Run with Docker
npm run docker:test
```

## Folder Structure

```
playwright-web/
├── .cursor/rules/              — AI development rules (10 .mdc files)
├── config/
│   └── env.config.ts           — Environment configuration
├── enums/
│   ├── routes.enum.ts          — Application routes
│   ├── user-roles.enum.ts      — User roles
│   └── api-endpoints.enum.ts   — API endpoint paths
├── fixtures/
│   ├── base.fixture.ts         — All Page + Flow fixtures, re-exports test/expect
│   └── api/
│       ├── api-request.helper.ts — Typed API methods (GET, POST, PUT, DELETE)
│       └── schemas/
│           └── example.schema.ts — Zod response schemas
├── flows/
│   ├── auth.flow.ts            — Authentication workflows
│   └── navigation.flow.ts     — Navigation workflows
├── helpers/
│   └── network.helper.ts      — API route mocking utilities
├── pages/
│   ├── components/
│   │   └── navbar.component.ts — Shared navbar component
│   ├── home.page.ts            — Home page object
│   └── login.page.ts          — Login page object
├── test-data/
│   ├── factories/              — Faker-based data generators
│   │   ├── user.factory.ts
│   │   └── article.factory.ts
│   └── static/
│       └── invalid-logins.json — Static edge-case data
├── tests/
│   ├── auth.setup.ts           — Authentication setup project
│   ├── auth/
│   │   └── login.spec.ts       — Login feature tests
│   ├── home/
│   │   └── home.spec.ts        — Home page tests
│   ├── api/
│   │   └── example-api.spec.ts — API tests with Zod validation
│   ├── visual/
│   │   └── dashboard.visual.spec.ts — Percy visual regression
│   └── a11y/
│       └── home.a11y.spec.ts   — Accessibility tests
├── playwright.config.ts        — Playwright configuration
├── tsconfig.json               — TypeScript strict mode
├── eslint.config.mts           — ESLint 9+ flat config
├── .prettierrc                 — Prettier formatting rules
├── Jenkinsfile                 — CI/CD pipeline
├── Dockerfile                  — Docker test runner
├── docker-compose.yml          — Docker Compose orchestration
└── package.json                — Dependencies and scripts
```

## How to Add a New Page Object

1. Create `pages/{name}.page.ts`
2. Add `readonly` locators in the constructor using semantic locators
3. Add atomic action methods with explicit return types
4. Register in `fixtures/base.fixture.ts`

```typescript
// pages/settings.page.ts
import { type Locator, type Page } from '@playwright/test';

export class SettingsPage {
    readonly page: Page;
    readonly saveButton: Locator;

    constructor(page: Page) {
        this.page = page;
        this.saveButton = page.getByRole('button', { name: 'Save' });
    }

    async clickSave(): Promise<void> {
        await this.saveButton.click();
    }
}
```

Then register in `fixtures/base.fixture.ts`:

```typescript
import { SettingsPage } from '../pages/settings.page.js';

// Add to PageFixtures type
settingsPage: SettingsPage;

// Add to base.extend
settingsPage: async ({ page }, use) => {
    await use(new SettingsPage(page));
},
```

## How to Add a New Flow

1. Create `flows/{name}.flow.ts`
2. Inject page objects via constructor
3. Compose page actions into meaningful business operations
4. Register in `fixtures/base.fixture.ts`

```typescript
// flows/settings.flow.ts
import { SettingsPage } from '../pages/settings.page.js';

export class SettingsFlow {
    constructor(private settingsPage: SettingsPage) {}

    async updateAndSave(): Promise<void> {
        // compose page actions
        await this.settingsPage.clickSave();
    }
}
```

## How to Add a New Spec

1. Create `tests/{feature}/{name}.spec.ts`
2. Import `test` and `expect` from `fixtures/base.fixture.js`
3. Use flows for actions, specs own all assertions
4. Tag every test with at least one tag

```typescript
// tests/settings/settings.spec.ts
import { test, expect } from '../../fixtures/base.fixture.js';

test.describe('Settings', { tag: '@regression' }, () => {
    test('should save settings', { tag: '@smoke' }, async ({ settingsFlow, settingsPage }) => {
        await test.step('When the user saves settings', async () => {
            await settingsFlow.updateAndSave();
        });

        await test.step('Then a success message appears', async () => {
            await expect(settingsPage.saveButton).toBeDisabled();
        });
    });
});
```

## How to Add a New API Schema

1. Create `fixtures/api/schemas/{name}.schema.ts`
2. Define schema with Zod and export the inferred type
3. Use in API spec with `schema.parse(body)`

```typescript
// fixtures/api/schemas/article.schema.ts
import { z } from 'zod/v4';

export const ArticleSchema = z.object({
    id: z.number(),
    title: z.string(),
    body: z.string(),
});

export type Article = z.infer<typeof ArticleSchema>;
```

## Test Tagging Guide

| Tag | Purpose | When to run |
|---|---|---|
| `@smoke` | Critical happy-path | Every PR, every deployment |
| `@regression` | Full coverage | Nightly |
| `@critical` | Business-critical flows | Every PR + nightly |
| `@slow` | Tests >30 seconds | Nightly only |
| `@visual` | Percy visual regression | Nightly or on-demand |
| `@a11y` | Accessibility checks | Nightly or on-demand |
| `@api` | API-only tests | Every PR |

```bash
# Filter by tag
npx playwright test --tag @smoke
npx playwright test --tag "not @slow"
npx playwright test --tag "@critical and @smoke"
```

## Multi-Environment Setup

```bash
# Local (default)
npx playwright test

# Staging
TEST_ENV=staging npx playwright test

# Production (smoke only)
TEST_ENV=production npx playwright test --tag @smoke
```

Environment files: `.env` (local), `.env.dev`, `.env.staging`, `.env.production` — all gitignored except `.env.example`.

## npm Scripts Reference

| Script | Description |
|---|---|
| `npm test` | Run all tests |
| `npm run test:smoke` | Run smoke tests only |
| `npm run test:dev` | Run against dev environment |
| `npm run test:staging` | Run against staging |
| `npm run test:prod` | Run smoke tests against production |
| `npm run test:visual` | Run Percy visual tests |
| `npm run test:visual:local` | Run visual tests without Percy |
| `npm run docker:test` | Run all tests in Docker |
| `npm run docker:test:smoke` | Run smoke tests in Docker |
| `npm run docker:shell` | Open shell in Docker container |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Run ESLint with auto-fix |
| `npm run format` | Format with Prettier |

## Docker Setup

Tests run in Playwright's official Docker image for consistent, reproducible results.

```bash
# Run all tests
docker compose up --build --abort-on-container-exit

# Run specific tags
docker compose run --rm playwright npx playwright test --tag @smoke

# Debug shell
docker compose run --rm playwright /bin/bash
```

**Important**: The Playwright npm package version must match the Docker image tag.

## CI/CD (Jenkins)

The `Jenkinsfile` defines a declarative pipeline running inside Docker:

- **PR commits**: `@smoke`, `@critical`, `@api` (fast feedback)
- **Merge to main**: Full regression minus `@slow`
- **Nightly**: All tags + Percy visual tests

Required Jenkins plugins: Docker Pipeline, Bitbucket Branch Source, HTML Publisher, JUnit.

## Code Quality

- **ESLint**: TypeScript + Playwright rules, no `any`, no `page.pause()`, no `test.skip()`
- **Prettier**: Single quotes, 4-space indent, trailing commas
- **Husky + lint-staged**: Pre-commit hook blocks bad code automatically
- **TypeScript strict mode**: Compile-time type safety

## Naming Conventions

| Artifact | Pattern | Example |
|---|---|---|
| Page class / file | `{Name}Page` / `{name}.page.ts` | `LoginPage` / `login.page.ts` |
| Component | `{Name}Component` / `{name}.component.ts` | `NavbarComponent` |
| Flow | `{Name}Flow` / `{name}.flow.ts` | `AuthFlow` |
| Spec | `{name}.spec.ts` | `login.spec.ts` |
| Visual spec | `{name}.visual.spec.ts` | `dashboard.visual.spec.ts` |
| A11y spec | `{name}.a11y.spec.ts` | `home.a11y.spec.ts` |
| Factory | `{Name}Factory` / `{name}.factory.ts` | `UserFactory` |
| Schema | `{Name}Schema` | `UserResponseSchema` |
