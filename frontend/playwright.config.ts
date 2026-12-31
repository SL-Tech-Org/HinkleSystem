import { defineConfig, devices } from '@playwright/test';
import process from 'node:process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const credentialsFile = resolve(__dirname, '.env.e2e');
if (existsSync(credentialsFile)) {
    process.loadEnvFile(credentialsFile);
}

export default defineConfig({

    testDir: './e2e',

    timeout: 30000,

    expect: {
        timeout: 5000
    },

    retries: 0,
    workers: 1,
    maxFailures: 3,

    reporter: [
        ['list'],
        ['html', { open: 'never' }]
    ],

    use: {
        // Existing scenarios assert English copy. First-visit tests start with empty storage.
        storageState: {
            cookies: [],
            origins: ['http://localhost:4200', 'http://localhost:4201'].map(origin => ({
                origin,
                localStorage: [{ name: 'hinkle.language', value: 'en' }]
            }))
        },
        trace: process.env.CI ? 'off' : 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure'
    },

    projects: [
        {
            name: 'customer',
            testDir: './e2e/customer',
            use: {
                ...devices['Desktop Chrome'],
                viewport: {
                    width: 1440,
                    height: 900
                },
                baseURL: 'http://localhost:4200'
            }
        },
        {
            name: 'employee',
            testDir: './e2e/employee',
            grepInvert: /@schedule-mobile/,
            use: {
                ...devices['Desktop Chrome'],
                viewport: {
                    width: 1440,
                    height: 900
                },
                baseURL: 'http://localhost:4201'
            }
        },
        {
            name: 'customer-mobile',
            testDir: './e2e/customer',
            testMatch: [
                '**/rbac.spec.ts',
                '**/mobile.spec.ts',
                '**/language.spec.ts',
                '**/service-details-mobile.spec.ts',
                '**/appointments-history.spec.ts',
                '**/appointment-availability-capacity.spec.ts',
                '**/appointment-cancellation.spec.ts',
            ],
            use: {
                ...devices['iPhone 13'],
                browserName: 'chromium',
                baseURL: 'http://localhost:4200'
            }
        },
        {
            name: 'employee-mobile',
            testDir: './e2e/employee',
            grepInvert: /@schedule-desktop/,
            testMatch: [
                '**/rbac.spec.ts',
                '**/service-edit.spec.ts',
                '**/service-edit-errors.spec.ts',
                '**/vehicle-management.spec.ts',
                '**/employee-management.spec.ts',
                '**/work-schedule.spec.ts',
                '**/discount-management.spec.ts',
                '**/appointment-assignment.spec.ts',
                '**/dashboard.spec.ts',
            ],
            use: {
                ...devices['iPhone 13'],
                browserName: 'chromium',
                baseURL: 'http://localhost:4201'
            }
        }
    ],

    webServer: [
        {
            command: process.platform === 'win32' ? '.\\gradlew.bat bootRun' : './gradlew bootRun',
            cwd: resolve(__dirname, '..'),
            url: 'http://localhost:8080/actuator/health',
            timeout: 180000,
            reuseExistingServer: process.env.E2E_BACKEND_STARTED === 'true' || !process.env.CI
        },
        {
            command: 'npm run start:customer -- --prebundle=false',
            url: 'http://localhost:4200',
            timeout: 120000,
            reuseExistingServer: !process.env.CI
        },
        {
            command: 'npm run start:employee -- --prebundle=false',
            url: 'http://localhost:4201',
            timeout: 120000,
            reuseExistingServer: !process.env.CI
        }
    ]
});
