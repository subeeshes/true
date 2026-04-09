import { z } from 'zod/v4';

export const UserResponseSchema = z.object({
    id: z.number(),
    username: z.string(),
    email: z.string().email(),
    role: z.enum(['admin', 'editor', 'viewer']),
});

export type UserResponse = z.infer<typeof UserResponseSchema>;
