import { Component, inject, OnInit, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService, LanguageService } from 'shared';

@Component({
    selector: 'app-complete-registration',
    imports: [FormsModule],
    template: `
        <main class="finish-registration">
            <h1>{{ text().completeRegistrationTitle }}</h1>
            @if (ready()) {
                <p>{{ text().completeRegistrationPrompt }}</p>
                <form #form="ngForm" (ngSubmit)="complete(form)">
                    <label for="finish-first-name">{{ text().firstName }}</label>
                    <input id="finish-first-name" name="firstName" [(ngModel)]="firstName"
                           #firstNameControl="ngModel" required [pattern]="nameLengthPattern"
                           autocomplete="given-name">
                    @if (firstNameControl.invalid && (firstNameControl.dirty || firstNameControl.touched)) {
                        <small role="alert">{{ text().completeRegistrationNameLength }}</small>
                    }
                    <label for="finish-last-name">{{ text().lastName }}</label>
                    <input id="finish-last-name" name="lastName" [(ngModel)]="lastName"
                           #lastNameControl="ngModel" required [pattern]="nameLengthPattern"
                           autocomplete="family-name">
                    @if (lastNameControl.invalid && (lastNameControl.dirty || lastNameControl.touched)) {
                        <small role="alert">{{ text().completeRegistrationNameLength }}</small>
                    }
                    <label for="finish-phone">{{ text().phone }}</label>
                    <input id="finish-phone" name="phoneNumber" [(ngModel)]="phoneNumber"
                           required type="tel" autocomplete="tel"
                           pattern="^[0-9 ().+-]{10,11}$">
                    @if (error()) {
                        <p role="alert">{{ error() }}</p>
                    }
                    <button type="submit" [disabled]="form.invalid || loading()">
                        {{ text().completeRegistrationAction }}
                    </button>
                </form>
                <a href="/verify-email">{{ text().completeVerificationFirst }}</a>
            }
        </main>
    `,
    styles: [`
        .finish-registration { width: min(100% - 2rem, 28rem); margin: 4rem auto;
            padding: 2rem; background: #fff; color: #10233e; border-radius: .75rem; }
        form { display: grid; gap: .75rem; }
        input { padding: .65rem; border: 1px solid #607088; border-radius: .25rem; }
        button { padding: .75rem; background: #082d54; color: white; border: 0;
            border-radius: .25rem; cursor: pointer; }
        button:disabled { opacity: .6; }
        [role="alert"] { color: #a22a24; }
        a { display: inline-block; margin-top: 1rem; color: #082d54; }
    `]
})
export class CompleteRegistration implements OnInit {
    private readonly auth = inject(AuthService);
    private readonly http = inject(HttpClient);
    private readonly router = inject(Router);
    private readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;
    readonly ready = signal(false);
    readonly loading = signal(false);
    readonly error = signal('');
    // Registration sends trimmed names, so only count characters between the first and last non-whitespace.
    readonly nameLengthPattern = String.raw`\s*\S[\s\S]{1,13}\S\s*`;
    firstName = '';
    lastName = '';
    phoneNumber = '';

    ngOnInit(): void {
        void this.initialize();
    }

    private async initialize(): Promise<void> {
        await this.auth.waitForAuth();
        const user = this.auth.getCurrentUser();
        if (!user) {
            await this.router.navigate(['/login']);
            return;
        }
        try {
            await user.reload();
            if (!user.emailVerified) {
                await this.router.navigate(['/verify-email']);
                return;
            }
            this.ready.set(true);
        } catch {
            this.error.set(this.text().completeRegistrationFailed);
            this.ready.set(true);
        }
    }

    async complete(form: NgForm): Promise<void> {
        if (form.invalid || this.loading()) return;
        const user = this.auth.getCurrentUser();
        if (!user) {
            await this.router.navigate(['/login']);
            return;
        }
        this.loading.set(true);
        this.error.set('');
        try {
            await user.reload();
            if (!user.emailVerified) {
                await this.router.navigate(['/verify-email']);
                return;
            }
            const token = await user.getIdToken(true);
            await firstValueFrom(this.http.post('/api/customers/register', {
                firstName: this.firstName.trim(),
                lastName: this.lastName.trim(),
                phoneNumber: this.phoneNumber.trim()
            }, {headers: {Authorization: `Bearer ${token}`}}));
            await user.getIdToken(true);
            await this.router.navigate(['/']);
        } catch (failure) {
            this.error.set(failure instanceof HttpErrorResponse && failure.status === 403
                ? this.text().completeVerificationFirst
                : this.text().completeRegistrationFailed);
        } finally {
            this.loading.set(false);
        }
    }
}
