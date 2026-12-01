import { defineConfig } from '@playwright/test';
import process from 'node:process';

export default defineConfig({
    testDir: './e2e',

    projects: [
        {
            name: 'customer',
            testDir: './e2e/customer',
            use: { baseURL: 'http://localhost:4200' },
        },
        {
            name: 'employee',
            testDir: './e2e/employee',
            use: { baseURL: 'http://localhost:4201' },
        },
    ],

    webServer: [
        {
            command: 'npm run start:customer',
            url: 'http://localhost:4200',
            timeout: 90000,
            reuseExistingServer: !process.env.CI,
        },
        {
            command: 'npm run start:employee',
            url: 'http://localhost:4201',
            timeout: 90000,
            reuseExistingServer: !process.env.CI,
        },
    ],
});