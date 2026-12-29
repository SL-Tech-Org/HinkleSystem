import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';

import { NgForm } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';

import {
    AuthService,
    LanguageService,
    PublicNavbar,
    PublicFooter
} from 'shared';

import { FirebaseError } from 'firebase/app';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { Registration } from '../../app/pages/registration/registration';

@Component({
    selector: 'lib-public-navbar',
    template: '',
    standalone: true
})
class MockPublicNavbar {}

@Component({
    selector: 'lib-public-footer',
    template: '',
    standalone: true
})
class MockPublicFooter {}

describe('Registration', () => {

    const VALIDATE_URL = '/api/customers/validate-email';

    const VERIFICATION_URL = '/api/customers/email-verification';

    const REGISTER_URL = '/api/customers/register';

    const EMAIL = 'customer@example.com';

    const PASSWORD = 'Password123';

    let component: Registration;
    let fixture: ComponentFixture<Registration>;
    let http: HttpTestingController;
    let languageService: LanguageService;
    let router: Router;

    let previousLanguage: string | null;
    let previousDocumentLanguage: string;

    const account = {
        uid: 'customer-uid',
        email: EMAIL,
        emailVerified: false,
        getIdToken: vi.fn(),
        reload: vi.fn()
    };

    let currentUser: typeof account | null;

    const authService = {
        waitForAuth: vi.fn(),
        getCurrentUser: vi.fn(),
        createUserWithEmailAndPassword: vi.fn()
    };

    beforeEach(async () => {

        vi.resetAllMocks();

        previousLanguage = localStorage.getItem('hinkle.language');

        previousDocumentLanguage = document.documentElement.lang;

        currentUser = null;

        account.emailVerified = false;

        account.getIdToken.mockResolvedValue('firebase-id-token');

        account.reload.mockResolvedValue(undefined);

        authService.waitForAuth.mockResolvedValue(undefined);

        authService.getCurrentUser.mockImplementation(
            () => currentUser
        );

        authService.createUserWithEmailAndPassword
            .mockImplementation(async () => {

                currentUser = account;

                return account;
            });

        await TestBed.configureTestingModule({
            imports: [Registration],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: authService
                }
            ]
        })
            .overrideComponent(Registration, {
                remove: {
                    imports: [
                        PublicNavbar,
                        PublicFooter
                    ]
                },
                add: {
                    imports: [
                        MockPublicNavbar,
                        MockPublicFooter
                    ]
                }
            })
            .compileComponents();

        http = TestBed.inject(HttpTestingController);

        languageService = TestBed.inject(LanguageService);

        languageService.setLanguage('en');

        router = TestBed.inject(Router);

        vi.spyOn(router, 'navigate').mockResolvedValue(true);

        fixture = TestBed.createComponent(Registration);

        component = fixture.componentInstance;

        fixture.detectChanges();

        await fixture.whenStable();

        fixture.detectChanges();
    });

    afterEach(() => {

        try {
            http.verify();
        } finally {

            vi.restoreAllMocks();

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

    function createForm(invalid = false): NgForm {

        return {
            invalid,
            control: {
                markAllAsTouched: vi.fn()
            }
        } as unknown as NgForm;
    }

    function fillValidRegistration(): void {

        component.firstName = 'Ada';
        component.lastName = 'Lovelace';
        component.email = EMAIL;
        component.phoneNumber = '5145551234';
        component.password = PASSWORD;
        component.confirmPassword = PASSWORD;
    }

    function acceptEmailDomain(): void {

        const request = http.expectOne(VALIDATE_URL);

        expect(request.request.method).toBe('POST');

        request.flush(null, {
            status: 204,
            statusText: 'No Content'
        });
    }

    function expectVerificationRequest() {

        return vi.waitFor(() =>
            http.expectOne(request =>
                request.url === VERIFICATION_URL &&
                request.method === 'POST'
            )
        );
    }

    function expectRegistrationRequest() {

        return vi.waitFor(() =>
            http.expectOne(request =>
                request.url === REGISTER_URL &&
                request.method === 'POST'
            )
        );
    }

    function acceptVerificationRequest(
        request: Awaited<ReturnType<typeof expectVerificationRequest>>
    ): void {

        request.flush(null, {
            status: 204,
            statusText: 'No Content'
        });
    }

    async function enterVerificationStage(): Promise<void> {

        fillValidRegistration();

        const registration = component.registration(
            createForm()
        );

        acceptEmailDomain();

        const request = await expectVerificationRequest();

        acceptVerificationRequest(request);

        await registration;

        fixture.detectChanges();

        expect(component.awaitingVerification()).toBe(true);
    }

    function expectNoVerificationRequest(): void {

        http.expectNone(
            request => request.url === VERIFICATION_URL
        );
    }

    function expectNoRegistrationRequest(): void {

        http.expectNone(REGISTER_URL);
    }

    // Initialization

    it('should create', () => {

        expect(component).toBeTruthy();
    });

    it('initializes with empty registration fields', () => {

        expect(component.firstName).toBe('');
        expect(component.lastName).toBe('');
        expect(component.email).toBe('');
        expect(component.phoneNumber).toBe('');
        expect(component.password).toBe('');
        expect(component.confirmPassword).toBe('');

        expect(component.isLoading()).toBe(false);
        expect(component.isComplete()).toBe(false);
        expect(component.awaitingVerification()).toBe(false);
        expect(component.verificationEmailSent()).toBe(false);
        expect(component.submitted()).toBe(false);
    });

    it('displays the registration form initially', () => {

        expect(
            fixture.nativeElement.querySelector('form')
        ).not.toBeNull();

        expect(
            fixture.nativeElement.querySelector('.verification-panel')
        ).toBeNull();
    });

    it('updates the registration page when language changes', () => {

        languageService.setLanguage('fr');

        fixture.detectChanges();

        expect(
            fixture.nativeElement
                .querySelector('.form-heading h2')
                .textContent.trim()
        ).toBe(languageService.text().createTitle);

        languageService.setLanguage('en');

        fixture.detectChanges();

        expect(
            fixture.nativeElement
                .querySelector('.form-heading h2')
                .textContent.trim()
        ).toBe(languageService.text().createTitle);
    });

    // Password visibility

    it('toggles password visibility', () => {

        const input: HTMLInputElement =
            fixture.nativeElement.querySelector('#password');

        expect(component.showPassword()).toBe(false);
        expect(input.type).toBe('password');

        component.togglePassword();

        fixture.detectChanges();

        expect(component.showPassword()).toBe(true);
        expect(input.type).toBe('text');

        component.togglePassword();

        fixture.detectChanges();

        expect(component.showPassword()).toBe(false);
        expect(input.type).toBe('password');
    });

    it('toggles confirmation password visibility', () => {

        const input: HTMLInputElement =
            fixture.nativeElement.querySelector('#confirmPassword');

        expect(component.showConfirmPassword()).toBe(false);
        expect(input.type).toBe('password');

        component.toggleConfirmPassword();

        fixture.detectChanges();

        expect(component.showConfirmPassword()).toBe(true);
        expect(input.type).toBe('text');

        component.toggleConfirmPassword();

        fixture.detectChanges();

        expect(component.showConfirmPassword()).toBe(false);
        expect(input.type).toBe('password');
    });

    // Registration form validation

    it('marks an invalid registration form as touched',
        async () => {

            const form = createForm(true);

            await component.registration(form);

            expect(form.control.markAllAsTouched)
                .toHaveBeenCalled();

            expect(component.submitted()).toBe(true);

            expect(component.isLoading()).toBe(false);

            expect(authService.createUserWithEmailAndPassword)
                .not.toHaveBeenCalled();

            http.expectNone(VALIDATE_URL);
        }
    );

    it('rejects the actual empty registration form',
        async () => {

            const form = fixture.debugElement
                .query(By.directive(NgForm))
                .injector.get(NgForm);

            await vi.waitFor(() => {

                fixture.detectChanges();

                expect(form.invalid).toBe(true);
            });

            await component.registration(form);

            fixture.detectChanges();

            expect(form.control.touched).toBe(true);

            expect(
                fixture.nativeElement.querySelectorAll('.field-error')
                    .length
            ).toBeGreaterThan(0);

            expect(authService.createUserWithEmailAndPassword)
                .not.toHaveBeenCalled();

            http.expectNone(VALIDATE_URL);
        }
    );

    it('rejects mismatched passwords', async () => {

        fillValidRegistration();

        component.confirmPassword = 'DifferentPassword123';

        await component.registration(createForm());

        expect(component.submitted()).toBe(true);

        expect(component.isLoading()).toBe(false);

        expect(authService.createUserWithEmailAndPassword)
            .not.toHaveBeenCalled();

        http.expectNone(VALIDATE_URL);

        expectNoVerificationRequest();

        expectNoRegistrationRequest();
    });

    // Email domain validation happy paths

    it('validates the trimmed email before creating a Firebase account',
        async () => {

            fillValidRegistration();

            component.email = ` ${EMAIL} `;

            const registration = component.registration(
                createForm()
            );

            const validation = http.expectOne(VALIDATE_URL);

            expect(validation.request.method).toBe('POST');

            expect(validation.request.body).toEqual({
                email: EMAIL
            });

            expect(authService.createUserWithEmailAndPassword)
                .not.toHaveBeenCalled();

            validation.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            const verification = await expectVerificationRequest();

            expect(authService.waitForAuth)
                .toHaveBeenCalled();

            expect(authService.createUserWithEmailAndPassword)
                .toHaveBeenCalledWith(EMAIL, PASSWORD);

            acceptVerificationRequest(verification);

            await registration;

            expect(component.awaitingVerification()).toBe(true);

            expect(component.isLoading()).toBe(false);

            expectNoRegistrationRequest();
        }
    );

    it('disables registration while email validation is pending',
        async () => {

            fillValidRegistration();

            const registration = component.registration(
                createForm()
            );

            fixture.detectChanges();

            const button: HTMLButtonElement =
                fixture.nativeElement.querySelector(
                    'button[type="submit"]'
                );

            expect(component.isLoading()).toBe(true);

            expect(button.disabled).toBe(true);

            expect(button.textContent?.trim()).toBe(
                languageService.text().creating
            );

            acceptEmailDomain();

            const verification = await expectVerificationRequest();

            acceptVerificationRequest(verification);

            await registration;

            expect(component.isLoading()).toBe(false);
        }
    );

    // Email domain validation negative paths

    it.each([
        { status: 422, key: 'emailDomainInvalid' },
        { status: 429, key: 'emailValidationCooldown' },
        { status: 503, key: 'emailValidationUnavailable' },
        { status: 400, key: 'invalidForm' },
        { status: 500, key: 'serverError' }
    ] as const)(
        'rejects registration when email validation returns $status',
        async ({ status, key }) => {

            fillValidRegistration();

            const registration = component.registration(
                createForm()
            );

            http.expectOne(VALIDATE_URL).flush(
                {},
                {
                    status,
                    statusText: 'Email validation failed'
                }
            );

            await registration;

            fixture.detectChanges();

            expect(component.errorMessage()).toBe(
                languageService.text()[key]
            );

            expect(component.isLoading()).toBe(false);

            expect(component.awaitingVerification()).toBe(false);

            expect(authService.waitForAuth)
                .not.toHaveBeenCalled();

            expect(authService.createUserWithEmailAndPassword)
                .not.toHaveBeenCalled();

            expectNoVerificationRequest();

            expectNoRegistrationRequest();

            expect(
                fixture.nativeElement
                    .querySelector('.error-message')
                    .textContent.trim()
            ).toBe(languageService.text()[key]);
        }
    );

    it('handles network failure during email domain validation',
        async () => {

            fillValidRegistration();

            const registration = component.registration(
                createForm()
            );

            http.expectOne(VALIDATE_URL).error(
                new ProgressEvent('error')
            );

            await registration;

            expect(component.errorMessage()).toBe(
                languageService.text().unreachable
            );

            expect(component.isLoading()).toBe(false);

            expect(authService.createUserWithEmailAndPassword)
                .not.toHaveBeenCalled();

            expectNoVerificationRequest();
        }
    );

    // Firebase account creation negative paths

    it.each([
        {
            code: 'auth/email-already-in-use',
            key: 'emailTaken'
        },
        {
            code: 'auth/invalid-email',
            key: 'emailInvalid'
        },
        {
            code: 'auth/weak-password',
            key: 'weakPassword'
        },
        {
            code: 'auth/network-request-failed',
            key: 'offline'
        },
        {
            code: 'auth/too-many-requests',
            key: 'attempts'
        },
        {
            code: 'auth/user-token-expired',
            key: 'verificationSessionExpired'
        },
        {
            code: 'auth/internal-error',
            key: 'createFailed'
        }
    ] as const)(
        'displays appropriate message for Firebase error $code',
        async ({ code, key }) => {

            fillValidRegistration();

            authService.createUserWithEmailAndPassword
                .mockRejectedValueOnce(
                    new FirebaseError(code, 'Account creation failed')
                );

            const registration = component.registration(
                createForm()
            );

            acceptEmailDomain();

            await registration;

            expect(component.errorMessage()).toBe(
                languageService.text()[key]
            );

            expect(component.isLoading()).toBe(false);

            expect(component.awaitingVerification()).toBe(false);

            expect(component.isComplete()).toBe(false);

            expectNoVerificationRequest();

            expectNoRegistrationRequest();
        }
    );

    it('handles unexpected authentication errors',
        async () => {

            fillValidRegistration();

            authService.waitForAuth.mockRejectedValueOnce(
                new Error('Authentication unavailable')
            );

            const registration = component.registration(
                createForm()
            );

            acceptEmailDomain();

            await registration;

            expect(component.errorMessage()).toBe(
                languageService.text().retryError
            );

            expect(component.isLoading()).toBe(false);

            expect(authService.createUserWithEmailAndPassword)
                .not.toHaveBeenCalled();

            expectNoVerificationRequest();
        }
    );

    // Verification email happy paths

    it('requests a verification email after creating the account',
        async () => {

            fillValidRegistration();

            const registration = component.registration(
                createForm()
            );

            acceptEmailDomain();

            const verification = await expectVerificationRequest();

            expect(verification.request.method).toBe('POST');

            expect(verification.request.body).toEqual({});

            expect(
                verification.request.headers.get('Authorization')
            ).toBe('Bearer firebase-id-token');

            expect(
                verification.request.params.get('language')
            ).toBe('en');

            expect(account.getIdToken)
                .toHaveBeenCalledWith(true);

            acceptVerificationRequest(verification);

            await registration;

            expect(component.awaitingVerification()).toBe(true);

            expect(component.verificationEmailSent()).toBe(true);

            expect(component.successMessage()).toBe(
                languageService.text().verificationEmailSent
            );

            expect(component.isComplete()).toBe(false);

            expect(router.navigate).not.toHaveBeenCalled();

            expectNoRegistrationRequest();
        }
    );

    it('requests the verification email in French',
        async () => {

            languageService.setLanguage('fr');

            fillValidRegistration();

            const registration = component.registration(
                createForm()
            );

            acceptEmailDomain();

            const verification = await expectVerificationRequest();

            expect(
                verification.request.params.get('language')
            ).toBe('fr');

            acceptVerificationRequest(verification);

            await registration;

            expect(component.successMessage()).toBe(
                languageService.text().verificationEmailSent
            );
        }
    );

    it('clears passwords after creating the Firebase account',
        async () => {

            await enterVerificationStage();

            expect(component.password).toBe('');

            expect(component.confirmPassword).toBe('');
        }
    );

    it('displays the verification panel instead of the registration form',
        async () => {

            await enterVerificationStage();

            expect(
                fixture.nativeElement.querySelector('form')
            ).toBeNull();

            const panel =
                fixture.nativeElement.querySelector('.verification-panel');

            expect(panel).not.toBeNull();

            expect(
                panel.querySelector('h2').textContent.trim()
            ).toBe(languageService.text().verifyEmailTitle);

            expect(
                panel.querySelector('.verification-email')
                    .textContent.trim()
            ).toBe(EMAIL);

            expect(
                panel.querySelector('.success-message')
                    .textContent.trim()
            ).toBe(languageService.text().verificationEmailSent);

            expect(
                panel.querySelector('.resend-button')
            ).not.toBeNull();
        }
    );

    // Verification email negative paths

    it.each([
        { status: 400, key: 'invalidForm' },
        { status: 401, key: 'verifyFailed' },
        { status: 403, key: 'customerDenied' },
        { status: 422, key: 'emailDomainInvalid' },
        { status: 429, key: 'verificationCooldown' },
        { status: 503, key: 'setupFailed' },
        { status: 500, key: 'serverError' }
    ] as const)(
        'handles verification email failure with HTTP $status',
        async ({ status, key }) => {

            fillValidRegistration();

            const registration = component.registration(
                createForm()
            );

            acceptEmailDomain();

            const verification = await expectVerificationRequest();

            verification.flush(
                {},
                {
                    status,
                    statusText: 'Verification email failed'
                }
            );

            await registration;

            fixture.detectChanges();

            expect(component.errorMessage()).toBe(
                languageService.text()[key]
            );

            expect(component.awaitingVerification()).toBe(true);

            expect(component.verificationEmailSent()).toBe(false);

            expect(component.isComplete()).toBe(false);

            expect(component.isLoading()).toBe(false);

            expect(component.successMessage()).toBe('');

            expect(
                fixture.nativeElement.querySelector('.resend-button')
            ).not.toBeNull();

            expectNoRegistrationRequest();
        }
    );

    it('rejects verification email request when no account is authenticated',
        async () => {

            fillValidRegistration();

            authService.createUserWithEmailAndPassword
                .mockImplementationOnce(async () => {

                    currentUser = null;

                    return account;
                });

            const registration = component.registration(
                createForm()
            );

            acceptEmailDomain();

            await registration;

            expect(component.errorMessage()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(component.verificationEmailSent()).toBe(false);

            expect(component.isLoading()).toBe(false);

            expectNoVerificationRequest();

            expectNoRegistrationRequest();
        }
    );

    // Resend verification happy paths

    it('successfully resends the verification email',
        async () => {

            await enterVerificationStage();

            account.getIdToken.mockClear();

            const resend = component.resendVerificationEmail();

            expect(component.isLoading()).toBe(true);

            const request = await expectVerificationRequest();

            expect(
                request.request.headers.get('Authorization')
            ).toBe('Bearer firebase-id-token');

            expect(account.getIdToken)
                .toHaveBeenCalledWith(true);

            acceptVerificationRequest(request);

            await resend;

            expect(component.verificationEmailSent()).toBe(true);

            expect(component.successMessage()).toBe(
                languageService.text().verificationEmailSent
            );

            expect(component.isLoading()).toBe(false);

            expect(authService.createUserWithEmailAndPassword)
                .toHaveBeenCalledTimes(1);

            expectNoRegistrationRequest();
        }
    );

    it('allows a replacement email after the initial email failed',
        async () => {

            fillValidRegistration();

            const registration = component.registration(
                createForm()
            );

            acceptEmailDomain();

            const firstRequest = await expectVerificationRequest();

            firstRequest.flush(
                {},
                {
                    status: 503,
                    statusText: 'Service Unavailable'
                }
            );

            await registration;

            expect(component.verificationEmailSent()).toBe(false);

            expect(component.awaitingVerification()).toBe(true);

            const resend = component.resendVerificationEmail();

            const secondRequest = await expectVerificationRequest();

            acceptVerificationRequest(secondRequest);

            await resend;

            expect(component.verificationEmailSent()).toBe(true);

            expect(component.errorMessage()).toBe('');

            expect(authService.createUserWithEmailAndPassword)
                .toHaveBeenCalledTimes(1);
        }
    );

    // Resend verification negative paths

    it('displays cooldown message when verification is resent too quickly',
        async () => {

            await enterVerificationStage();

            const resend = component.resendVerificationEmail();

            const request = await expectVerificationRequest();

            request.flush(
                {},
                {
                    status: 429,
                    statusText: 'Too Many Requests'
                }
            );

            await resend;

            expect(component.errorMessage()).toBe(
                languageService.text().verificationCooldown
            );

            expect(component.successMessage()).toBe('');

            expect(component.isLoading()).toBe(false);
        }
    );

    it('rejects resend when the Firebase session is missing',
        async () => {

            await enterVerificationStage();

            currentUser = null;

            await component.resendVerificationEmail();

            expect(component.errorMessage()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(component.isLoading()).toBe(false);

            expectNoVerificationRequest();
        }
    );

    it('rejects resend when a different account is authenticated',
        async () => {

            await enterVerificationStage();

            currentUser = {
                uid: 'another-uid',
                email: 'another@example.com',
                emailVerified: false,
                getIdToken: vi.fn(),
                reload: vi.fn()
            };

            await component.resendVerificationEmail();

            expect(component.errorMessage()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(currentUser.getIdToken)
                .not.toHaveBeenCalled();

            expectNoVerificationRequest();
        }
    );

    it('prevents duplicate resend requests while loading',
        async () => {

            await enterVerificationStage();

            account.getIdToken.mockClear();

            const firstResend = component.resendVerificationEmail();

            await component.resendVerificationEmail();

            const verification = await expectVerificationRequest();

            acceptVerificationRequest(verification);

            await firstResend;

            expect(account.getIdToken)
                .toHaveBeenCalledTimes(1);

            expectNoVerificationRequest();
        }
    );

    // Complete registration happy paths

    it('completes registration after the email is verified',
        async () => {

            await enterVerificationStage();

            component.firstName = ' Ada ';
            component.lastName = ' Lovelace ';
            component.phoneNumber = ' 5145551234 ';

            account.getIdToken.mockClear();

            account.reload.mockImplementationOnce(async () => {

                account.emailVerified = true;
            });

            const completion = component.completeRegistration();

            const registration = await expectRegistrationRequest();

            expect(account.reload).toHaveBeenCalled();

            expect(registration.request.method).toBe('POST');

            expect(registration.request.body).toEqual({
                firstName: 'Ada',
                lastName: 'Lovelace',
                phoneNumber: '5145551234'
            });

            expect(
                registration.request.headers.get('Authorization')
            ).toBe('Bearer firebase-id-token');

            registration.flush({
                firstName: 'Ada',
                lastName: 'Lovelace',
                email: EMAIL,
                phoneNumber: '5145551234'
            });

            await completion;

            fixture.detectChanges();

            expect(account.getIdToken)
                .toHaveBeenCalledTimes(2);

            expect(account.getIdToken)
                .toHaveBeenNthCalledWith(1, true);

            expect(account.getIdToken)
                .toHaveBeenNthCalledWith(2, true);

            expect(component.isComplete()).toBe(true);

            expect(component.successMessage()).toBe(
                languageService.text().created
            );

            expect(component.isLoading()).toBe(false);

            expect(router.navigate)
                .toHaveBeenCalledWith(['/']);

            expect(authService.createUserWithEmailAndPassword)
                .toHaveBeenCalledTimes(1);
        }
    );

    // Complete registration negative paths

    it('prevents registration completion before email verification',
        async () => {

            await enterVerificationStage();

            account.emailVerified = false;

            account.getIdToken.mockClear();

            await component.completeRegistration();

            fixture.detectChanges();

            expect(account.reload).toHaveBeenCalled();

            expect(component.errorMessage()).toBe(
                languageService.text().emailNotVerified
            );

            expect(component.isComplete()).toBe(false);

            expect(component.isLoading()).toBe(false);

            expect(account.getIdToken)
                .not.toHaveBeenCalled();

            expect(router.navigate).not.toHaveBeenCalled();

            expectNoRegistrationRequest();

            expect(
                fixture.nativeElement
                    .querySelector('.error-message')
                    .textContent.trim()
            ).toBe(languageService.text().emailNotVerified);
        }
    );

    it('rejects registration completion when the session has expired',
        async () => {

            await enterVerificationStage();

            currentUser = null;

            await component.completeRegistration();

            expect(component.errorMessage()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(component.isComplete()).toBe(false);

            expect(component.isLoading()).toBe(false);

            expect(account.reload).not.toHaveBeenCalled();

            expectNoRegistrationRequest();

            expect(router.navigate).not.toHaveBeenCalled();
        }
    );

    it('rejects registration completion for a different account',
        async () => {

            await enterVerificationStage();

            currentUser = {
                uid: 'another-uid',
                email: 'another@example.com',
                emailVerified: true,
                getIdToken: vi.fn(),
                reload: vi.fn()
            };

            await component.completeRegistration();

            expect(component.errorMessage()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(currentUser.reload)
                .not.toHaveBeenCalled();

            expect(component.isComplete()).toBe(false);

            expectNoRegistrationRequest();
        }
    );

    it('rejects registration when the account changes during token refresh',
        async () => {

            await enterVerificationStage();

            account.emailVerified = true;

            account.getIdToken.mockImplementationOnce(async () => {

                currentUser = {
                    uid: 'another-uid',
                    email: 'another@example.com',
                    emailVerified: true,
                    getIdToken: vi.fn(),
                    reload: vi.fn()
                };

                return 'old-account-token';
            });

            await component.completeRegistration();

            expect(component.errorMessage()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(component.isComplete()).toBe(false);

            expect(component.isLoading()).toBe(false);

            expectNoRegistrationRequest();

            expect(router.navigate).not.toHaveBeenCalled();
        }
    );

    it('handles Firebase reload failure',
        async () => {

            await enterVerificationStage();

            account.reload.mockRejectedValueOnce(
                new FirebaseError(
                    'auth/user-token-expired',
                    'Session expired'
                )
            );

            await component.completeRegistration();

            expect(component.errorMessage()).toBe(
                languageService.text().verificationSessionExpired
            );

            expect(component.isComplete()).toBe(false);

            expect(component.isLoading()).toBe(false);

            expectNoRegistrationRequest();
        }
    );

    it.each([
        { status: 400, key: 'invalidForm' },
        { status: 401, key: 'verifyFailed' },
        { status: 403, key: 'customerDenied' },
        { status: 409, key: 'serverError' },
        { status: 503, key: 'setupFailed' },
        { status: 500, key: 'serverError' }
    ] as const)(
        'handles registration endpoint failure with HTTP $status',
        async ({ status, key }) => {

            await enterVerificationStage();

            account.emailVerified = true;

            const completion = component.completeRegistration();

            const registration = await expectRegistrationRequest();

            registration.flush(
                {},
                {
                    status,
                    statusText: 'Registration failed'
                }
            );

            await completion;

            expect(component.errorMessage()).toBe(
                languageService.text()[key]
            );

            expect(component.isComplete()).toBe(false);

            expect(component.isLoading()).toBe(false);

            expect(component.awaitingVerification()).toBe(true);

            expect(component.successMessage()).toBe('');

            expect(router.navigate).not.toHaveBeenCalled();
        }
    );

    it('prevents duplicate registration completion requests',
        async () => {

            await enterVerificationStage();

            account.emailVerified = true;

            account.getIdToken.mockClear();

            const firstCompletion = component.completeRegistration();

            expect(component.isLoading()).toBe(true);

            await component.completeRegistration();

            const registration = await expectRegistrationRequest();

            registration.flush({
                email: EMAIL
            });

            await firstCompletion;

            expect(account.reload).toHaveBeenCalledTimes(1);

            expect(account.getIdToken)
                .toHaveBeenCalledTimes(2);

            expect(router.navigate)
                .toHaveBeenCalledTimes(1);

            expect(component.isComplete()).toBe(true);

            expectNoRegistrationRequest();
        }
    );

    it('does not redirect when the account changes after registration',
        async () => {

            await enterVerificationStage();

            account.emailVerified = true;

            account.getIdToken
                .mockResolvedValueOnce('firebase-id-token')
                .mockImplementationOnce(async () => {

                    currentUser = {
                        uid: 'another-uid',
                        email: 'another@example.com',
                        emailVerified: true,
                        getIdToken: vi.fn(),
                        reload: vi.fn()
                    };

                    return 'refreshed-token';
                });

            const completion = component.completeRegistration();

            const registration = await expectRegistrationRequest();

            registration.flush({
                email: EMAIL
            });

            await completion;

            expect(component.isComplete()).toBe(true);

            expect(component.isLoading()).toBe(false);

            expect(router.navigate).not.toHaveBeenCalled();
        }
    );

    // Duplicate registration prevention

    it('prevents duplicate initial registration requests',
        async () => {

            fillValidRegistration();

            const firstRegistration = component.registration(
                createForm()
            );

            expect(component.isLoading()).toBe(true);

            await component.registration(createForm());

            const validation = http.expectOne(VALIDATE_URL);

            validation.flush(null, {
                status: 204,
                statusText: 'No Content'
            });

            const verification = await expectVerificationRequest();

            acceptVerificationRequest(verification);

            await firstRegistration;

            expect(authService.createUserWithEmailAndPassword)
                .toHaveBeenCalledTimes(1);

            http.expectNone(VALIDATE_URL);

            expectNoVerificationRequest();
        }
    );

    it('prevents creating another account while awaiting verification',
        async () => {

            await enterVerificationStage();

            await component.registration(createForm());

            expect(authService.createUserWithEmailAndPassword)
                .toHaveBeenCalledTimes(1);

            http.expectNone(VALIDATE_URL);

            expectNoVerificationRequest();
        }
    );

    // Guard conditions

    it.each([
        'loading',
        'complete',
        'awaitingVerification'
    ])(
        'does not start registration when state is %s',
        async state => {

            fillValidRegistration();

            if (state === 'loading') {
                component.isLoading.set(true);
            } else if (state === 'complete') {
                component.isComplete.set(true);
            } else {
                component.awaitingVerification.set(true);
            }

            await component.registration(createForm());

            expect(authService.createUserWithEmailAndPassword)
                .not.toHaveBeenCalled();

            http.expectNone(VALIDATE_URL);

            expectNoVerificationRequest();
        }
    );

    it.each([
        'loading',
        'complete',
        'notAwaitingVerification'
    ])(
        'does not resend verification when state is %s',
        async state => {

            component.awaitingVerification.set(true);

            if (state === 'loading') {
                component.isLoading.set(true);
            } else if (state === 'complete') {
                component.isComplete.set(true);
            } else {
                component.awaitingVerification.set(false);
            }

            await component.resendVerificationEmail();

            expectNoVerificationRequest();

            expect(account.getIdToken).not.toHaveBeenCalled();
        }
    );

    it.each([
        'loading',
        'complete',
        'notAwaitingVerification'
    ])(
        'does not complete registration when state is %s',
        async state => {

            component.awaitingVerification.set(true);

            if (state === 'loading') {
                component.isLoading.set(true);
            } else if (state === 'complete') {
                component.isComplete.set(true);
            } else {
                component.awaitingVerification.set(false);
            }

            await component.completeRegistration();

            expectNoRegistrationRequest();

            expect(account.reload).not.toHaveBeenCalled();

            expect(account.getIdToken).not.toHaveBeenCalled();

            expect(router.navigate).not.toHaveBeenCalled();
        }
    );
});