import { LanguageService, MessageKey, PublicFooter, PublicNavbar, AuthService } from 'shared';
import { Component, inject, signal } from '@angular/core';
import { FirebaseError } from 'firebase/app';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
@Component({
    selector: 'app-registration',
    imports: [PublicFooter,PublicNavbar,FormsModule,RouterLink],
    templateUrl: './registration.html',
    styleUrl: './registration.css'
})
export class Registration {
    private readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);
    private readonly http = inject(HttpClient);

    private readonly errorMessageKey = signal<MessageKey | null>(null);
    readonly errorMessage = this.i18n.message(this.errorMessageKey);
    private readonly successMessageKey = signal<MessageKey | null>(null);
    readonly successMessage = this.i18n.message(this.successMessageKey);
    readonly isLoading = signal(false);
    readonly isComplete = signal(false);

    firstName = '';
    lastName = '';
    email = '';
    phoneNumber = '';
    password = '';
    confirmPassword = '';

    readonly showPassword = signal(false);
    readonly submitted = signal(false);
    readonly showConfirmPassword = signal(false);

    togglePassword(): void {
    this.showPassword.update(show => !show);
}

toggleConfirmPassword(): void {
    this.showConfirmPassword.update(show => !show);
}

    async registration(form: NgForm): Promise<void> {
        if (this.isLoading() || this.isComplete()) {
            return;
        }

        this.errorMessageKey.set(null);
        this.submitted.set(true);
        

        if (form.invalid) {
        form.control.markAllAsTouched();
        document.querySelector<HTMLElement>('form input.ng-invalid')?.focus();
        return;
    }

    if (this.password !== this.confirmPassword) {
        document.getElementById('confirmPassword')?.focus();
        return;
    }
    this.isLoading.set(true);

    try {
            const email = this.email.trim();

            // After a page reload Firebase needs a moment to restore the session.
            await this.authService.waitForAuth();
            let user = this.authService.getCurrentUser();
            // let createdHere = false;

            // Reuse the signed-in account only if a previous profile setup was interrupted.
            if (!user || user.email?.toLowerCase() !== email.toLowerCase()) {
                user = await this.authService.createUserWithEmailAndPassword(
                    email,
                    this.password
                );
                // createdHere = true;
            }

            await firstValueFrom(
                this.http.post<unknown>('/api/customers/register', {
                    firstName: this.firstName.trim(),
                    lastName: this.lastName.trim(),
                    phoneNumber: this.phoneNumber.trim()
                })
            );


            await user.getIdToken(true); // refresh to pick up the CUSTOMER role

            this.isComplete.set(true);
            this.successMessageKey.set('created');
            await new Promise(resolve => setTimeout(resolve, 2000));
            await this.router.navigate(['/']);
        } catch (error) {
            this.handleError(error);
        } finally {
            this.isLoading.set(false);
        }
    }

    private handleError(error: unknown): void {
        if (error instanceof FirebaseError) {
            this.errorMessageKey.set(this.firebaseMessage(error.code));
        } else if (error instanceof HttpErrorResponse) {
            this.errorMessageKey.set(this.serverMessage(error.status));
        } else {
            this.errorMessageKey.set('retryError');
        }
    }

    private firebaseMessage(code: string): MessageKey {
        switch (code) {
            case 'auth/email-already-in-use':
                return 'emailTaken';
            case 'auth/invalid-email':
                return 'emailInvalid';
            case 'auth/weak-password':
                return 'weakPassword';
            case 'auth/network-request-failed':
                return 'offline';
            case 'auth/too-many-requests':
                return 'attempts';
            default:
                return 'createFailed';
        }
    }

    private serverMessage(status: number): MessageKey {
        switch (status) {
            case 0:
                return 'unreachable';
            case 400:
                return 'invalidForm';
            case 401:
                return 'verifyFailed';
            case 403:
                return 'customerDenied';
            case 503:
                return 'setupFailed';
            default:
                return 'serverError';
        }
    }
}
