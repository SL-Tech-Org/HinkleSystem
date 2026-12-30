import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {HttpClient, HttpErrorResponse} from '@angular/common/http';
import {Location} from '@angular/common';
import {firstValueFrom} from 'rxjs';
import {
    LanguageService,
    MessageKey,
    AuthService
} from 'shared';
import {FormsModule} from '@angular/forms';
import {FirebaseError} from 'firebase/app';

type VerificationState =
    'ready' |
    'loading' |
    'success' |
    'expired' |
    'invalid' |
    'used' |
    'retry';

@Component({
    selector: 'app-email-verification',
    imports: [FormsModule],
    templateUrl: './email-verification.html',
    styleUrl: './email-verification.css'
})
export class EmailVerification implements OnInit {

    private readonly route = inject(ActivatedRoute);
    private readonly http = inject(HttpClient);
    private readonly location = inject(Location);
    private readonly i18n = inject(LanguageService);

    readonly text = this.i18n.text;

    readonly state = signal<VerificationState>('invalid');

    private readonly errorMessageKey = signal<MessageKey | null>(null);

    readonly errorMessage = this.i18n.message(this.errorMessageKey);

    private token: string | null = null;

    private readonly authService = inject(AuthService);

    readonly resendReady = signal(false);
    readonly isResending = signal(false);
    readonly resendSuccess = signal(false);

    readonly resendAccountEmail = signal<string | null>(null);
    private resendAccountUid: string | null = null;

    private readonly resendErrorKey = signal<MessageKey | null>(null);
    readonly resendError = this.i18n.message(this.resendErrorKey);

    resendEmail = '';
    resendPassword = '';

    ngOnInit(): void {

        void this.loadResendAccount();

        const language = this.route.snapshot.queryParamMap.get('lang');

        if (language === 'en' || language === 'fr') {
            this.i18n.setLanguage(language);
        }

        const fragment = this.route.snapshot.fragment ?? '';

        const parameters = new URLSearchParams(fragment);

        this.token = parameters.get('token');

        if (!this.token || !/^[A-Za-z0-9_-]{43}$/.test(this.token)) {

            this.state.set('invalid');
            return;
        }

        this.state.set('ready');
    }

    private async loadResendAccount(): Promise<void> {
        try {
            await this.authService.waitForAuth();

            const user = this.authService.getCurrentUser();

            this.resendAccountEmail.set(user?.email ?? null);
            this.resendAccountUid = user?.uid ?? null;

        } catch {
            this.resendErrorKey.set('retryError');
        } finally {
            this.resendReady.set(true);
        }
    }

    async requestReplacement(): Promise<void> {

        if (this.isResending() || !this.resendReady()) {
            return;
        }

        this.isResending.set(true);
        this.resendErrorKey.set(null);
        this.resendSuccess.set(false);

        try {
            await this.authService.waitForAuth();

            let user = this.authService.getCurrentUser();

            if (this.resendAccountUid) {
                if (!user || user.uid !== this.resendAccountUid) {
                    this.resendErrorKey.set('verificationSessionExpired');
                    return;
                }
            } else {
                if (user) {
                    this.resendAccountEmail.set(user.email);
                    this.resendAccountUid = user.uid;
                    return;
                }

                user = await this.authService.login(
                    this.resendEmail.trim(),
                    this.resendPassword,
                    false
                );

                this.resendAccountEmail.set(user.email);
                this.resendAccountUid = user.uid;
            }

            const token = await user.getIdToken(true);

            if (this.authService.getCurrentUser()?.uid !== user.uid) {
                this.resendErrorKey.set('verificationSessionExpired');
                return;
            }

            await firstValueFrom(
                this.http.post<void>(
                    '/api/customers/email-verification',
                    {},
                    {
                        params: {
                            language: this.i18n.language()
                        },
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                )
            );

            this.resendSuccess.set(true);

        } catch (error) {

            if (error instanceof FirebaseError) {
                if (error.code === 'auth/too-many-requests') {
                    this.resendErrorKey.set('loginAttempts');
                } else if (error.code === 'auth/network-request-failed') {
                    this.resendErrorKey.set('networkError');
                } else {
                    this.resendErrorKey.set('invalidCredentials');
                }

            } else if (error instanceof HttpErrorResponse) {

                switch (error.status) {
                    case 429:
                        this.resendErrorKey.set('verificationCooldown');
                        break;

                    case 422:
                        this.resendErrorKey.set('emailDomainInvalid');
                        break;

                    case 401:
                        this.resendErrorKey.set('verificationSessionExpired');
                        break;

                    case 403:
                        this.resendErrorKey.set('customerDenied');
                        break;

                    default:
                        this.resendErrorKey.set('retryError');
                }

            } else {
                this.resendErrorKey.set('retryError');
            }

        } finally {
            this.resendPassword = '';
            this.isResending.set(false);
        }
    }

    async verifyEmail(): Promise<void> {

        if (
            !this.token ||
            (this.state() !== 'ready' && this.state() !== 'retry')
        ) {
            return;
        }

        this.state.set('loading');
        this.errorMessageKey.set(null);

        try {
            await firstValueFrom(
                this.http.post<void>(
                    '/api/customers/email-verification/confirm',
                    {token: this.token}
                )
            );

            this.state.set('success');
            this.token = null;

            this.location.replaceState(
                '/verify-email',
                `lang=${this.i18n.language()}`
            );

        } catch (error) {

            if (error instanceof HttpErrorResponse) {
                switch (error.status) {
                    case 400:
                    case 403:
                        this.state.set('invalid');
                        break;

                    case 409:
                        this.state.set('used');
                        break;

                    case 410:
                        this.state.set('expired');
                        break;

                    case 429:
                        this.state.set('retry');
                        this.errorMessageKey.set(
                            'emailValidationCooldown'
                        );
                        break;

                    default:
                        this.state.set('retry');
                        this.errorMessageKey.set('retryError');
                }
            } else {
                this.state.set('retry');
                this.errorMessageKey.set('retryError');
            }
        }
    }
}
