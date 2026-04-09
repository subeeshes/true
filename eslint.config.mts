import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import playwright from 'eslint-plugin-playwright';
import prettierConfig from 'eslint-config-prettier';

export default tseslint.config(
    eslint.configs.recommended,
    ...tseslint.configs.recommended,
    {
        files: ['**/*.ts'],
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
            'no-console': 'error',
        },
    },
    {
        files: ['tests/**/*.ts'],
        ...playwright.configs['flat/recommended'],
        rules: {
            ...playwright.configs['flat/recommended'].rules,
            'playwright/missing-playwright-await': 'error',
            'playwright/no-page-pause': 'error',
            'playwright/no-skipped-test': 'error',
        },
    },
    {
        files: ['tests/visual/**/*.ts'],
        rules: {
            'playwright/expect-expect': ['warn', { assertFunctionNames: ['percySnapshot'] }],
        },
    },
    prettierConfig,
    {
        ignores: ['node_modules/', 'dist/', 'playwright-report/', 'test-results/'],
    },
);
