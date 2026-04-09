import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
