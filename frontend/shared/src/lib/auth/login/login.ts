import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import { AuthService } from '../auth';

@Component({
    selector: 'lib-login',
    imports: [FormsModule, RouterLink],
    templateUrl: './login.html',
    styleUrl: './login.css'
})
export class Login {
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);

    email = '';
    password = '';
    showPassword = false;
    rememberMe = false;
    readonly errorMessage = signal('');
    readonly isLoading = signal(false);

    togglePasswordVisibility(): void {
        this.showPassword = !this.showPassword;
    }

    async login(): Promise<void> {
        if (this.isLoading()) {
            return;
        }

        this.errorMessage.set('');
        this.isLoading.set(true);

        try {
            await this.authService.login(
                this.email.trim(),
                this.password,
                this.rememberMe
            );

            this.password = '';

            await this.router.navigate(['/']);

        } catch (error) {
            this.handleError(error);
        } finally {
            this.isLoading.set(false);
        }
    }

    private handleError(error: unknown): void {
        if (error instanceof FirebaseError) {
            switch (error.code) {
                case 'auth/invalid-credential':
                case 'auth/user-not-found':
                case 'auth/wrong-password':
                case 'auth/invalid-email':
                    this.errorMessage.set(
                        'Invalid email or password. Please try again.'
                    );
                    break;

                case 'auth/too-many-requests':
                    this.errorMessage.set(
                        'Too many login attempts. Please try again later.'
                    );
                    break;

                case 'auth/network-request-failed':
                    this.errorMessage.set(
                        'Network error. Please check your internet connection.'
                    );
                    break;

                default:
                    this.errorMessage.set(
                        'Unable to sign in. Please try again.'
                    );
            }
        } else {
            this.errorMessage.set(
                'An unexpected error occurred. Please try again.'
            );
        }
    }
}