import { Component, inject, InjectionToken, OnInit, signal } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FormsModule, NgForm } from '@angular/forms';
import { FirebaseError } from 'firebase/app';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '../../config/firebase.config';
import { LanguageService } from '../../i18n/language.service';

export const PASSWORD_RESET_ACTIONS = new InjectionToken<{
    verify: (code: string) => Promise<string>;
    confirm: (code: string, password: string) => Promise<void>;
}>('Password reset actions', {
    providedIn: 'root',
    factory: () => ({
        verify: code => verifyPasswordResetCode(auth, code),
        confirm: (code, password) => confirmPasswordReset(auth, code, password)
    })
});

@Component({
    selector: 'lib-reset-password',
    imports: [FormsModule],
    template: `
        <main class="recovery-page">
            <h1>{{ text().resetPasswordTitle }}</h1>
            @if (state() === 'checking') {
                <p role="status">{{ text().checkingResetLink }}</p>
            } @else if (state() === 'invalid') {
                <p role="alert">{{ text().invalidResetLink }}</p>
                <a href="/forgot-password">{{ text().requestAnotherLink }}</a>
            } @else if (state() === 'success') {
                <p role="status">{{ text().passwordResetSuccess }}</p>
                <p><a href="/login">{{ text().customerSignIn }}</a></p>
                <p><a [href]="staffLoginUrl">{{ text().staffSignIn }}</a></p>
            } @else {
                <form #form="ngForm" (ngSubmit)="submit(form)">
                    <label for="new-password">{{ text().newPassword }}</label>
                    <input id="new-password" name="newPassword" type="password"
                           [(ngModel)]="password" required
                           pattern="^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}$"
                           autocomplete="new-password">
                    <small>{{ text().passwordHint }}</small>
                    <label for="confirm-new-password">{{ text().confirm }}</label>
                    <input id="confirm-new-password" name="confirmPassword" type="password"
                           [(ngModel)]="confirmation" required autocomplete="new-password">
                    @if (mismatch()) {
                        <p role="alert">{{ text().mismatch }}</p>
                    }
                    @if (failed()) {
                        <p role="alert">{{ text().resetFailed }}</p>
                    }
                    <button type="submit" [disabled]="form.invalid || loading()">
                        {{ text().saveNewPassword }}
                    </button>
                </form>
            }
        </main>
    `,
    styleUrl: './password-recovery.css'
})
export class ResetPassword implements OnInit {
    private readonly route = inject(ActivatedRoute);
    private readonly location = inject(Location);
    private readonly i18n = inject(LanguageService);
    private readonly reset = inject(PASSWORD_RESET_ACTIONS);
    readonly text = this.i18n.text;
    readonly state = signal<'checking' | 'ready' | 'invalid' | 'success'>('checking');
    readonly loading = signal(false);
    readonly failed = signal(false);
    readonly mismatch = signal(false);
    password = '';
    confirmation = '';
    private code: string | null = null;
    readonly staffLoginUrl = window.location.hostname.includes('hinkle-customer')
        ? window.location.origin.replace('hinkle-customer', 'hinkle-staff') + '/login'
        : ['localhost', '127.0.0.1'].includes(window.location.hostname)
            ? window.location.protocol + '//' + window.location.hostname + ':4201/login'
            : '/login';

    ngOnInit(): void {
        const language = this.route.snapshot.queryParamMap.get('lang');
        if (language === 'en' || language === 'fr') this.i18n.setLanguage(language);
        const code = new URLSearchParams(this.route.snapshot.fragment ?? '').get('oobCode');
        // Remove the one-time code from browser history as soon as it is read.
        this.location.replaceState('/reset-password', 'lang=' + this.i18n.language());
        if (!code || !/^[A-Za-z0-9_-]+$/.test(code)) {
            this.state.set('invalid');
            return;
        }
        this.code = code;
        void this.reset.verify(code).then(
            () => this.state.set('ready'),
            () => this.state.set('invalid')
        );
    }

    async submit(form: NgForm): Promise<void> {
        if (form.invalid || this.loading() || !this.code || this.state() !== 'ready') return;
        this.mismatch.set(this.password !== this.confirmation);
        if (this.mismatch()) return;
        this.loading.set(true);
        this.failed.set(false);
        try {
            await this.reset.confirm(this.code, this.password);
            this.code = null;
            this.password = '';
            this.confirmation = '';
            this.state.set('success');
        } catch (error) {
            if (error instanceof FirebaseError &&
                ['auth/expired-action-code', 'auth/invalid-action-code'].includes(error.code)) {
                this.code = null;
                this.state.set('invalid');
            } else {
                this.failed.set(true);
            }
        } finally {
            this.loading.set(false);
        }
    }
}
