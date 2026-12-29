import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import {
    ActivatedRoute,
    convertToParamMap
} from '@angular/router';

import { AuthService, LanguageService } from 'shared';
import { FirebaseError } from 'firebase/app';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { EmailVerification } from '../../app/pages/email-verification/email-verification';

describe('EmailVerification', () => {

    const TOKEN = 'a'.repeat(43);

    const CONFIRM_URL =
        '/api/customers/email-verification/confirm';

    const RESEND_URL =
        '/api/customers/email-verification';

    const EMAIL = 'customer@example.com';

    let component: EmailVerification;
    let fixture: ComponentFixture<EmailVerification>;
    let http: HttpTestingController;
    let languageService: LanguageService;

    let previousLanguage: string | null;
    let previousDocumentLanguage: string;

    const account = {
        uid: 'customer-uid',
        email: EMAIL,
        getIdToken: vi.fn()
    };

    let currentUser: typeof account | null;

    const authService = {
        waitForAuth: vi.fn(),
        getCurrentUser: vi.fn(),
        login: vi.fn()
    };

    const location = {
        replaceState: vi.fn()
    };

    const route = {
        snapshot: {
            fragment: null as string | null,
            queryParamMap: convertToParamMap({})
        }
    };

    beforeEach(async () => {

        vi.resetAllMocks();

        previousLanguage = localStorage.getItem('hinkle.language');
        previousDocumentLanguage = document.documentElement.lang;

        currentUser = null;

        account.getIdToken.mockResolvedValue('firebase-id-token');

        authService.waitForAuth.mockResolvedValue(undefined);

        authService.getCurrentUser.mockImplementation(
            () => currentUser
        );

        await TestBed.configureTestingModule({
            imports: [EmailVerification],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                {
                    provide: ActivatedRoute,
                    useValue: route
                },
                {
                    provide: AuthService,
                    useValue: authService
                },
                {
                    provide: Location,
                    useValue: location
                }
            ]
        }).compileComponents();

        http = TestBed.inject(HttpTestingController);

        languageService = TestBed.inject(LanguageService);

        languageService.setLanguage('fr');
    });

    afterEach(() => {

        try {
            http.verify();
        } finally {

            if (previousLanguage === null) {
                localStorage.removeItem('hinkle.language');
            } else {
                localStorage.setItem(
                    'hinkle.language',
                    previousLanguage
                );
            }

            document.documentElement.lang =
                previousDocumentLanguage;
        }
    });

    async function startPage(
        fragment: string | null = `token=${TOKEN}`,
        language = 'en'
    ): Promise<void> {

        route.snapshot.fragment = fragment;

        route.snapshot.queryParamMap =
            convertToParamMap({ lang: language });

        fixture = TestBed.createComponent(EmailVerification);

        component = fixture.componentInstance;

        fixture.detectChanges();

        await fixture.whenStable();

        fixture.detectChanges();
    }

    function title(): string {

        return fixture.nativeElement
            .querySelector('#verification-title')
            .textContent.trim();
    }

    function expectResendRequest() {

        return vi.waitFor(() =>
            http.expectOne(request =>
                request.url === RESEND_URL &&
                request.method === 'POST'
            )
        );
    }

    // Initialization

    it('should create', async () => {

        await startPage();

        expect(component).toBeTruthy();
    });

    it('displays confirmation button for valid verification link',
        async () => {

            await startPage();

            expect(component.state()).toBe('ready');

            expect(title()).toBe(
                languageService.text().verifyEmailTitle
            );

            const button: HTMLButtonElement =
                fixture.nativeElement.querySelector('.primary-button');

            expect(button).toBeTruthy();

            expect(button.disabled).toBe(false);

            expect(button.textContent?.trim()).toBe(
                languageService.text().verifyEmailAction
            );

            http.expectNone(CONFIRM_URL);
        }
    );

    it.each([
        'en',
        'fr'
    ])('uses the requested language: %s', async language => {

        await startPage(`token=${TOKEN}`, language);

        expect(languageService.language()).toBe(language);

        expect(title()).toBe(
            languageService.text().verifyEmailTitle
        );
    });

    it('preserves selected language when URL language is unsupported',
        async () => {

            await startPage(`token=${TOKEN}`, 'invalid');

            expect(languageService.language()).toBe('fr');
        }
    );

    it.each([
        null,
        '',
        'token=',
        'token=invalid-token',
        `token=${'a'.repeat(44)}`,
        `token=${'a'.repeat(42)}!`
    ])('rejects invalid verification fragment: %s',
        async fragment => {

            await startPage(fragment);

            expect(component.state()).toBe('invalid');

            expect(title()).toBe(
                languageService.text().verificationInvalidTitle
            );

            await component.verifyEmail();

            http.expectNone(CONFIRM_URL);

            expect(
                fixture.nativeElement.querySelector('.resend-section')
            ).not.toBeNull();
        }
    );

    // Verification happy paths

    it('successfully verifies the email and removes token from URL',
        async () => {

            await startPage();

            const verification = component.verifyEmail();

            expect(component.state()).toBe('loading');

            const request = http.expectOne(CONFIRM_URL);

            expect(request.request.method).toBe('POST');

            expect(request.request.body).toEqual({
                token: TOKEN
            });

            request.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await verification;

            fixture.detectChanges();

            expect(component.state()).toBe('success');

            expect(title()).toBe(
                languageService.text().verificationSuccessTitle
            );

            expect(location.replaceState).toHaveBeenCalledWith(
                '/verify-email',
                'lang=en'
            );

            expect(
                fixture.nativeElement.querySelector('.resend-section')
            ).toBeNull();
        }
    );

    it('disables the verification button while request is pending',
        async () => {

            await startPage();

            const verification = component.verifyEmail();

            fixture.detectChanges();

            const button: HTMLButtonElement =
                fixture.nativeElement.querySelector('.primary-button');

            expect(component.state()).toBe('loading');
            expect(button.disabled).toBe(true);

            expect(button.textContent?.trim()).toBe(
                languageService.text().verifyingEmail
            );

            await component.verifyEmail();

            const request = http.expectOne(CONFIRM_URL);

            request.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await verification;

            expect(component.state()).toBe('success');

            http.expectNone(CONFIRM_URL);
        }
    );

    it('does not submit another request after successful verification',
        async () => {

            await startPage();

            const verification = component.verifyEmail();

            http.expectOne(CONFIRM_URL).flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await verification;

            expect(component.state()).toBe('success');

            await component.verifyEmail();

            http.expectNone(CONFIRM_URL);

            expect(component.state()).toBe('success');

            expect(location.replaceState).toHaveBeenCalledTimes(1);
        }
    );

    // Verification negative paths

    it.each([
        {
            status: 400,
            state: 'invalid',
            titleKey: 'verificationInvalidTitle'
        },
        {
            status: 403,
            state: 'invalid',
            titleKey: 'verificationInvalidTitle'
        },
        {
            status: 409,
            state: 'used',
            titleKey: 'verificationUsedTitle'
        },
        {
            status: 410,
            state: 'expired',
            titleKey: 'verificationExpiredTitle'
        }
    ] as const)(
        'displays $state message immediately when server returns $status',
        async ({ status, state, titleKey }) => {

            await startPage();

            const verification = component.verifyEmail();

            http.expectOne(CONFIRM_URL).flush(
                { message: 'Verification failed' },
                {
                    status,
                    statusText: 'Verification failed'
                }
            );

            await verification;

            fixture.detectChanges();

            expect(component.state()).toBe(state);

            expect(title()).toBe(
                languageService.text()[titleKey]
            );

            expect(
                fixture.nativeElement.querySelector('.resend-section')
            ).not.toBeNull();

            expect(location.replaceState)
                .not.toHaveBeenCalled();

            await component.verifyEmail();

            http.expectNone(CONFIRM_URL);
        }
    );

    it('displays retry message when verification is rate limited',
        async () => {

            await startPage();

            const verification = component.verifyEmail();

            http.expectOne(CONFIRM_URL).flush(
                {},
                {
                    status: 429,
                    statusText: 'Too Many Requests'
                }
            );

            await verification;

            fixture.detectChanges();

            expect(component.state()).toBe('retry');

            expect(component.errorMessage()).toBe(
                languageService.text().emailValidationCooldown
            );

            const alert =
                fixture.nativeElement.querySelector('[role="alert"]');

            expect(alert.textContent.trim()).toBe(
                languageService.text().emailValidationCooldown
            );
        }
    );

    it('displays retry message when server is unavailable',
        async () => {

            await startPage();

            const verification = component.verifyEmail();

            http.expectOne(CONFIRM_URL).flush(
                {},
                {
                    status: 503,
                    statusText: 'Service Unavailable'
                }
            );

            await verification;

            fixture.detectChanges();

            expect(component.state()).toBe('retry');

            expect(component.errorMessage()).toBe(
                languageService.text().retryError
            );
        }
    );

    it('allows verification retry after temporary failure',
        async () => {

            await startPage();

            const firstAttempt = component.verifyEmail();

            http.expectOne(CONFIRM_URL).flush(
                {},
                {
                    status: 503,
                    statusText: 'Service Unavailable'
                }
            );

            await firstAttempt;

            expect(component.state()).toBe('retry');

            const secondAttempt = component.verifyEmail();

            http.expectOne(CONFIRM_URL).flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await secondAttempt;

            expect(component.state()).toBe('success');

            expect(component.errorMessage()).toBe('');
        }
    );

    // Resend happy paths

    it('displays the current account when requesting another email',
        async () => {

            currentUser = account;

            await startPage(null);

            expect(component.resendReady()).toBe(true);

            expect(component.resendAccountEmail()).toBe(EMAIL);

            const accountEmail =
                fixture.nativeElement.querySelector('.account-email');

            expect(accountEmail.textContent.trim()).toBe(EMAIL);
        }
    );

    it('displays the sign-in form when no account is authenticated',
        async () => {

            await startPage(null);

            expect(component.resendAccountEmail()).toBeNull();

            expect(
                fixture.nativeElement.querySelector('#resendEmail')
            ).not.toBeNull();

            expect(
                fixture.nativeElement.querySelector('#resendPassword')
            ).not.toBeNull();

            await vi.waitFor(() => {

                fixture.detectChanges();

                const button: HTMLButtonElement =
                    fixture.nativeElement.querySelector(
                        'button[type="submit"]'
                    );

                expect(button.disabled).toBe(true);
            });
        }
    );

    it('successfully requests replacement email for authenticated account',
        async () => {

            currentUser = account;

            await startPage(null);

            const resend = component.requestReplacement();

            const request = await expectResendRequest();

            expect(request.request.body).toEqual({});

            expect(
                request.request.headers.get('Authorization')
            ).toBe('Bearer firebase-id-token');

            expect(
                request.request.params.get('language')
            ).toBe('en');

            expect(account.getIdToken)
                .toHaveBeenCalledWith(true);

            request.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await resend;

            fixture.detectChanges();

            expect(component.resendSuccess()).toBe(true);
            expect(component.isResending()).toBe(false);

            expect(
                fixture.nativeElement
                    .querySelector('.success-message')
                    .textContent.trim()
            ).toBe(
                languageService.text().verificationResendRequested
            );
        }
    );

    it('signs in before requesting replacement email',
        async () => {

            await startPage(null, 'fr');

            component.resendEmail = ` ${EMAIL} `;
            component.resendPassword = 'test-password';

            authService.login.mockImplementation(async () => {

                currentUser = account;

                return account;
            });

            const resend = component.requestReplacement();

            const request = await expectResendRequest();

            expect(authService.login).toHaveBeenCalledWith(
                EMAIL,
                'test-password',
                false
            );

            expect(
                request.request.params.get('language')
            ).toBe('fr');

            request.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await resend;

            expect(component.resendSuccess()).toBe(true);

            expect(component.resendAccountEmail()).toBe(EMAIL);

            expect(component.resendPassword).toBe('');
        }
    );

    it('prevents duplicate replacement requests while loading',
        async () => {

            currentUser = account;

            await startPage(null);

            const firstRequest = component.requestReplacement();

            expect(component.isResending()).toBe(true);

            await component.requestReplacement();

            const request = await expectResendRequest();

            request.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            await firstRequest;

            expect(account.getIdToken).toHaveBeenCalledTimes(1);

            http.expectNone(request => request.url === RESEND_URL);
        }
    );

    // Resend negative paths

    it.each([
        { status: 429, key: 'verificationCooldown' },
        { status: 422, key: 'emailDomainInvalid' },
        { status: 401, key: 'verificationSessionExpired' },
        { status: 403, key: 'customerDenied' },
        { status: 503, key: 'retryError' }
    ] as const)(
        'displays appropriate resend error for HTTP $status',
        async ({ status, key }) => {

            currentUser = account;

            await startPage(null);

            const resend = component.requestReplacement();

            const request = await expectResendRequest();

            request.flush(
                {},
                {
                    status,
                    statusText: 'Request failed'
                }
            );

            await resend;

            fixture.detectChanges();

            expect(component.resendError()).toBe(
                languageService.text()[key]
            );

            expect(component.resendSuccess()).toBe(false);
            expect(component.isResending()).toBe(false);

            expect(
                fixture.nativeElement
                    .querySelector('[role="alert"]')
                    .textContent.trim()
            ).toBe(languageService.text()[key]);
        }
    );

    it.each([
        {
            code: 'auth/invalid-credential',
            key: 'invalidCredentials'
        },
        {
            code: 'auth/too-many-requests',
            key: 'loginAttempts'
        },
        {
            code: 'auth/network-request-failed',
            key: 'networkError'
        }
    ] as const)(
        'displays login error for $code',
        async ({ code, key }) => {

            await startPage(null);

            component.resendEmail = EMAIL;
            component.resendPassword = 'test-password';

            authService.login.mockRejectedValue(
                new FirebaseError(code, 'Login failed')
            );

            await component.requestReplacement();

            expect(component.resendError()).toBe(
                languageService.text()[key]
            );

            expect(component.resendSuccess()).toBe(false);

            expect(component.resendPassword).toBe('');

            expect(component.isResending()).toBe(false);

            http.expectNone(
                request => request.url === RESEND_URL
            );
        }
    );

    it('rejects resend when authenticated account changes',
        async () => {

            currentUser = account;

            await startPage(null);

            currentUser = {
                uid: 'different-uid',
                email: 'another@example.com',
                getIdToken: vi.fn()
            };

            await component.requestReplacement();

            expect(component.resendError()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(component.resendSuccess()).toBe(false);

            http.expectNone(
                request => request.url === RESEND_URL
            );
        }
    );

    it('rejects resend when account changes during token refresh',
        async () => {

            currentUser = account;

            await startPage(null);

            account.getIdToken.mockImplementationOnce(async () => {

                currentUser = {
                    uid: 'different-uid',
                    email: 'another@example.com',
                    getIdToken: vi.fn()
                };

                return 'old-account-token';
            });

            await component.requestReplacement();

            expect(component.resendError()).toBe(
                languageService.text().verificationSessionExpired
            );

            http.expectNone(
                request => request.url === RESEND_URL
            );
        }
    );

    it('requires another click when a new session appears',
        async () => {

            await startPage(null);

            currentUser = account;

            await component.requestReplacement();

            expect(component.resendAccountEmail()).toBe(EMAIL);

            expect(component.resendSuccess()).toBe(false);

            http.expectNone(
                request => request.url === RESEND_URL
            );
        }
    );

    it('handles failure while restoring Firebase session',
        async () => {

            authService.waitForAuth.mockRejectedValueOnce(
                new Error('Authentication unavailable')
            );

            await startPage(null);

            expect(component.resendReady()).toBe(true);

            expect(component.resendError()).toBe(
                languageService.text().retryError
            );
        }
    );
});