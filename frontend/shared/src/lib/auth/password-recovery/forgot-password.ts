import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule, NgForm } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { LanguageService } from '../../i18n/language.service';

@Component({
    selector: 'lib-forgot-password',
    imports: [FormsModule],
    template: `
        <main class="recovery-page">
            <h1>{{ text().forgotPassword }}</h1>
            @if (sent()) {
                <p role="status">{{ text().resetRequestConfirmation }}</p>
            } @else {
                <p>{{ text().resetRequestPrompt }}</p>
                <form #form="ngForm" (ngSubmit)="request(form)">
                    <label for="recovery-email">{{ text().email }}</label>
                    <input id="recovery-email" type="email" name="email"
                           [(ngModel)]="email" required email autocomplete="email">
                    @if (failed()) {
                        <p role="alert">{{ text().resetRequestFailed }}</p>
                    }
                    <button type="submit" [disabled]="form.invalid || loading()">
                        {{ text().sendResetLink }}
                    </button>
                </form>
            }
            <a href="/login">{{ text().backToLogin }}</a>
        </main>
    `,
    styleUrl: './password-recovery.css'
})
export class ForgotPassword {
    private readonly http = inject(HttpClient);
    private readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;
    readonly loading = signal(false);
    readonly failed = signal(false);
    readonly sent = signal(false);
    email = '';

    async request(form: NgForm): Promise<void> {
        if (form.invalid || this.loading()) return;
        this.loading.set(true);
        this.failed.set(false);
        try {
            await firstValueFrom(this.http.post<void>(
                '/api/auth/password-reset', {email: this.email.trim()},
                {params: {language: this.i18n.language()}}
            ));
            this.sent.set(true);
        } catch {
            this.failed.set(true);
        } finally {
            this.loading.set(false);
        }
    }
}
