import { randomUUID } from 'node:crypto';
import { expect, Page, test } from '@playwright/test';

type Employee = {
    employeeId: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
};

type RegistrationBody = {
    firstName: string;
    lastName: string;
    phoneNumber: string;
};

type TestState = {
    employeeSignUpCalls: number;
    registrationRequests: Array<{
        body: RegistrationBody;
        headers: Record<string, string>;
    }>;
};

// Make a test-only token so the frontend Firebase client can finish sign-in.
// The backend endpoints are mocked below, so this token is never validated by
// or sent to the real backend.
function makeTestIdToken(uid: string, email: string): string {
    const header = Buffer.from(JSON.stringify({
        alg: 'RS256',
        typ: 'JWT'
    })).toString('base64url');

    const now = Math.floor(Date.now() / 1000);

    const payload = Buffer.from(JSON.stringify({
        aud: 'hinkle-51fe0',
        iss: 'https://securetoken.google.com/hinkle-51fe0',
        sub: uid,
        user_id: uid,
        email,
        email_verified: true,
        auth_time: now,
        iat: now,
        exp: now + 3600,
        firebase: {
            sign_in_provider: 'password',
            identities: {
                email: [email]
            }
        }
    })).toString('base64url');

    return `${header}.${payload}.test-signature`;
}

// Firebase calls accounts:lookup after sign-in and account creation.
// Decode the test JWT so one mock handles both the owner and employee IDs.
async function mockFirebaseAccountLookup(page: Page): Promise<void> {
    await page.route(
        /identitytoolkit\.googleapis\.com\/v1\/accounts:lookup/,
        async route => {
            const requestBody = route.request().postDataJSON() as {
                idToken: string;
            };
            const tokenParts = requestBody.idToken.split('.');
            const claims = JSON.parse(
                Buffer.from(tokenParts[1], 'base64url').toString('utf8')
            ) as { user_id?: string; sub?: string; email?: string };
            const uid = claims.user_id ?? claims.sub ?? 'e2e-user';
            const email = claims.email ?? '';

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    kind: 'identitytoolkit#GetAccountInfoResponse',
                    users: [{
                        localId: uid,
                        email,
                        emailVerified: true,
                        providerUserInfo: [{
                            providerId: 'password',
                            federatedId: email,
                            email,
                            rawId: email
                        }],
                        validSince: '0',
                        lastLoginAt: String(Date.now()),
                        createdAt: String(Date.now()),
                        lastRefreshAt: String(Date.now())
                    }]
                })
            });
        }
    );
}

// Sign into the frontend as a mocked owner. No real password or Firebase
// account is used; the login page receives dummy form values and Firebase's
// sign-in and current-user responses are intercepted.
async function signInAsMockOwner(page: Page): Promise<void> {
    const ownerUid = 'e2e-owner-user';
    const ownerEmail = 'owner-e2e@example.test';
    const ownerIdToken = makeTestIdToken(ownerUid, ownerEmail);

    await page.route(
        /identitytoolkit\.googleapis\.com\/v1\/accounts:signInWithPassword/,
        route => route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                kind: 'identitytoolkit#VerifyPasswordResponse',
                localId: ownerUid,
                email: ownerEmail,
                displayName: 'E2E Owner',
                idToken: ownerIdToken,
                registered: true,
                refreshToken: 'mock-owner-refresh-token',
                expiresIn: '3600'
            })
        })
    );

    // The login page asks the backend for the signed-in user's role.
    // This response lets the frontend owner route guard proceed.
    await page.route(
        /\/api\/auth\/current-user$/,
        route => route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                firebaseUid: ownerUid,
                role: 'OWNER'
            })
        })
    );


    await page.goto('/login');

    // The credentials are dummy values because Firebase sign-in is intercepted.
    await page.getByLabel('Email address').fill(ownerEmail);
    await page.getByRole('textbox', { name: 'Password' }).fill('dummy-test-password');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/owner-portal\/?$/);
}

// Intercept creation of the employee's separate Firebase account and the
// token refresh requested by getIdToken(true).
async function mockEmployeeFirebase(page: Page, state: TestState): Promise<void> {
    const employeeUid = `e2e-employee-${randomUUID()}`;
    let employeeEmail = '';

    await page.route(
        /identitytoolkit\.googleapis\.com\/v1\/accounts:signUp/,
        async route => {
            state.employeeSignUpCalls += 1;

            const requestBody = route.request().postDataJSON() as {
                email: string;
            };
            employeeEmail = requestBody.email;

            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    kind: 'identitytoolkit#SignupNewUserResponse',
                    localId: employeeUid,
                    email: employeeEmail,
                    idToken: makeTestIdToken(employeeUid, employeeEmail),
                    refreshToken: 'mock-employee-refresh-token',
                    expiresIn: '3600'
                })
            });
        }
    );


    await page.route(
        /securetoken\.googleapis\.com\/v1\/token/,
        async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    access_token: 'mock-employee-access-token',
                    expires_in: '3600',
                    token_type: 'Bearer',
                    refresh_token: 'mock-employee-refresh-token',
                    id_token: makeTestIdToken(employeeUid, employeeEmail),
                    user_id: employeeUid,
                    project_id: 'hinkle-51fe0'
                })
            });
        }
    );
}

// Replace the employee API with a predictable in-test response.
// The UI still makes its normal GET and POST requests.
async function mockEmployeeApi(
    page: Page,
    state: TestState,
    startingEmployees: Employee[] = [],
    registrationStatus = 200
): Promise<void> {
    await page.route(
        /\/api\/employees(?:\/register)?$/,
        async route => {
            const request = route.request();

            if (request.method() === 'GET') {
                await route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify(startingEmployees)
                });
                return;
            }

            if (request.method() === 'POST') {
                const body = request.postDataJSON() as RegistrationBody;
                state.registrationRequests.push({
                    body,
                    headers: request.headers()
                });

                if (registrationStatus === 409) {
                    await route.fulfill({
                        status: 409,
                        contentType: 'application/json',
                        body: JSON.stringify({
                            message: 'An account with this email address already exists.'
                        })
                    });
                    return;
                }

                // In the real flow, the email comes from Firebase and is returned
                // by the registration endpoint. The request body intentionally
                // contains only first name, last name, and phone number.
                const employee: Employee = {
                    employeeId: 'e2e-created-employee',
                    firstName: body.firstName,
                    lastName: body.lastName,
                    email: 'new-employee@example.test',
                    phoneNumber: body.phoneNumber
                };

                await route.fulfill({
                    status: registrationStatus,
                    contentType: 'application/json',
                    body: JSON.stringify(employee)
                });
                return;
            }

            await route.continue();
        }
    );
}

async function openEmployeePage(
    page: Page,
    startingEmployees: Employee[] = [],
    registrationStatus = 200
): Promise<TestState> {
    const state: TestState = {
        employeeSignUpCalls: 0,
        registrationRequests: []
    };

    // Register the lookup mock before either account signs in or gets created.
    await mockFirebaseAccountLookup(page);

    // Establish the mocked owner session first.
    await signInAsMockOwner(page);

    // Mock employee account creation and the employee API before opening the page.
    await mockEmployeeFirebase(page, state);
    await mockEmployeeApi(page, state, startingEmployees, registrationStatus);

    await page.goto('/owner-portal/employees');

    await expect(
        page.getByRole('heading', { name: 'Employee management' })
    ).toBeVisible();

    return state;
}

test('owner creates an employee and sees the new employee card', async ({
    page,
    isMobile
}) => {
    const existingEmployee: Employee = {
        employeeId: 'existing-employee',
        firstName: 'Alex',
        lastName: 'Existing',
        email: 'alex@example.test',
        phoneNumber: '514-555-0100'
    };

    const state = await openEmployeePage(page, [existingEmployee]);

    // Confirm the existing list loaded before starting the create flow.
    await expect(
        page.getByRole('heading', { name: 'Alex Existing' })
    ).toBeVisible();

    // Open the employee registration dialog.
    await page.locator('.page-header')
        .getByRole('button', { name: 'Add Employee' })
        .click();

    const dialog = page.getByRole('dialog', { name: 'Add employee' });
    await expect(dialog).toBeVisible();

    // On a phone viewport, verify the dialog fits within the screen.
    if (isMobile) {
        const bounds = await dialog.boundingBox();
        const viewport = page.viewportSize();

        expect(bounds).not.toBeNull();
        expect(viewport).not.toBeNull();
        expect(bounds!.x).toBeGreaterThanOrEqual(0);
        expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport!.width);
    }

    // Fill in the new employee's details.
    const uniqueEmail = `employee-${randomUUID()}@example.test`;

    await dialog.getByLabel('First name').fill('Taylor');
    await dialog.getByLabel('Last name').fill('Morgan');
    await dialog.getByLabel('Email address').fill(uniqueEmail);
    await dialog.getByLabel('Phone number').fill('514-555-0100');
    await dialog.getByLabel('Password').fill('StrongPassword123!');

    // Wait for the API call while submitting the form.
    const registrationRequestPromise = page.waitForRequest(request =>
        request.method() === 'POST' &&
        new URL(request.url()).pathname === '/api/employees/register'
    );

    await dialog.getByRole('button', { name: 'Save employee' }).click();

    const request = await registrationRequestPromise;
    const requestBody = request.postDataJSON();

    // Email and password go to Firebase Auth, not into the employee API body.
    expect(requestBody).toEqual({
        firstName: 'Taylor',
        lastName: 'Morgan',
        phoneNumber: '514-555-0100'
    });
    expect(requestBody).not.toHaveProperty('email');
    expect(requestBody).not.toHaveProperty('password');

    // The employee Firebase token is sent in the dedicated request header.
    expect(request.headers()['x-employee-id-token'])
        .toBe('Bearer mock-employee-access-token');

    // The owner session also supplies its authorization header.
    expect(request.headers()['authorization']).toMatch(/^Bearer /);

    // Wait for the UI to finish and display the newly created employee.
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('status'))
        .toContainText('The employee account was created.');
    await expect(
        page.getByRole('heading', { name: 'Taylor Morgan' })
    ).toBeVisible();

    // Check the created card has usable contact links.
    const newEmployeeCard = page.locator('.employee-card').filter({
        has: page.getByRole('heading', { name: 'Taylor Morgan' })
    });

    await expect(
        newEmployeeCard.getByRole('link', { name: 'new-employee@example.test' })
    ).toHaveAttribute('href', 'mailto:new-employee@example.test');

    await expect(
        newEmployeeCard.getByRole('link', { name: '514-555-0100' })
    ).toHaveAttribute('href', 'tel:514-555-0100');

    // On mobile, check the employee page itself does not overflow horizontally.
    if (isMobile) {
        const pageHasHorizontalOverflow = await page
            .locator('.employees-page')
            .evaluate(element => element.scrollWidth > element.clientWidth);

        expect(pageHasHorizontalOverflow).toBe(false);
    }

    // Ensure the owner remains in the owner portal after employee creation.
    await expect(page).toHaveURL(/\/owner-portal\/employees$/);

    expect(state.employeeSignUpCalls).toBe(1);
    expect(state.registrationRequests).toHaveLength(1);
});

test('owner sees validation errors and cannot submit an empty employee form', async ({
    page
}) => {
    const state = await openEmployeePage(page);

    // Open the form and submit it without filling any fields.
    await page.locator('.page-header')
        .getByRole('button', { name: 'Add Employee' })
        .click();

    const dialog = page.getByRole('dialog', { name: 'Add employee' });
    await dialog.getByRole('button', { name: 'Save employee' }).click();

    // Angular marks the invalid fields and displays their messages.
    await expect(dialog.locator('.field-error').first()).toBeVisible();

    // Invalid form submission must stop before Firebase or the backend is called.
    expect(state.employeeSignUpCalls).toBe(0);
    expect(state.registrationRequests).toHaveLength(0);
});

test('owner sees the duplicate-account message when registration returns 409', async ({
    page
}) => {
    const state = await openEmployeePage(page, [], 409);

    // Fill in a valid form so the request reaches the mocked API.
    await page.locator('.page-header')
        .getByRole('button', { name: 'Add Employee' })
        .click();

    const dialog = page.getByRole('dialog', { name: 'Add employee' });

    await dialog.getByLabel('First name').fill('Jordan');
    await dialog.getByLabel('Last name').fill('Lee');
    await dialog.getByLabel('Email address').fill(`duplicate-${randomUUID()}@example.test`);
    await dialog.getByLabel('Phone number').fill('514-555-0100');
    await dialog.getByLabel('Password').fill('StrongPassword123!');

    await dialog.getByRole('button', { name: 'Save employee' }).click();

    // A 409 response is mapped to the duplicate-email message in the form.
    await expect(dialog.locator('.form-error'))
        .toContainText('An account with this email address already exists.');

    // The dialog stays open so the owner can correct the information.
    await expect(dialog).toBeVisible();

    expect(state.employeeSignUpCalls).toBe(1);
    expect(state.registrationRequests).toHaveLength(1);
});