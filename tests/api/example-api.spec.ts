import { test, expect } from '@playwright/test';
import { apiGet } from '../../fixtures/api/api-request.helper.js';
import {
    UserResponseSchema,
    type UserResponse,
} from '../../fixtures/api/schemas/example.schema.js';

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
