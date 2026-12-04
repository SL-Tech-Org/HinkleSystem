import { Component, inject, signal } from '@angular/core';
import { Navbar } from '../../components/navbar/navbar';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from 'shared';
import { FormsModule } from '@angular/forms';
import { FirebaseError } from 'firebase/app';

@Component({
    selector: 'app-registration',
    imports: [Navbar,FormsModule],
    templateUrl: './registration.html',
    styleUrl: './registration.css'
})
export class Registration {
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);

    readonly errorMessage = signal('');
    readonly isLoading = signal(false);

    firstName = '';
    lastName = '';
    email = '';
    phoneNumber = '';
    password = '';
    confirmPassword = '';

async registration(): Promise<void> {
    if (this.isLoading()) {
        return;
    }

    this.errorMessage.set('');
    this.isLoading.set(true);

    try {
        if (this.password !== this.confirmPassword) {
            this.errorMessage.set('Passwords do not match.');
            return;
        }

        await this.authService.createUserWithEmailAndPassword(
            this.email.trim(),
            this.password
        );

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
            case 'auth/email-already-in-use':
                this.errorMessage.set('This email is already registered.');
                break;

            case 'auth/invalid-email':
                this.errorMessage.set('Please enter a valid email address.');
                break;

            case 'auth/weak-password':
                this.errorMessage.set('Your password must be 8 characters and have 1 uppercase, 1 lowercase and 1 number');
                break;

            case 'auth/network-request-failed':
                this.errorMessage.set('Network error. Please try again.');
                break;

            default:
                this.errorMessage.set('Unable to create your account. Please try again.');
        }
    } else {
        this.errorMessage.set('An unexpected error occurred.');
    }
}

}