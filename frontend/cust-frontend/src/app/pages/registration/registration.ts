import { Component, inject, signal } from '@angular/core';
import { PublicFooter, PublicNavbar } from 'shared';
import { AuthService } from 'shared';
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
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);
    private readonly http = inject(HttpClient);

    readonly errorMessage = signal('');
    readonly successMessage = signal('');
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

        this.errorMessage.set('');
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
            let createdHere = false;

            // Reuse the signed-in account only if a previous profile setup was interrupted.
            if (!user || user.email?.toLowerCase() !== email.toLowerCase()) {
                user = await this.authService.createUserWithEmailAndPassword(
                    email,
                    this.password
                );
                createdHere = true;
            }

            try {
                await firstValueFrom(
                    this.http.post<unknown>('/api/customers/register', {
                        firstName: this.firstName.trim(),
                        lastName: this.lastName.trim(),
                        phoneNumber: this.phoneNumber.trim()
                    })
                );
            } catch (error) {
                // Don't leave a half-registered account (and a "used" email) behind.
                if (createdHere) {
                    await user.delete().catch(() => undefined);
                }
                throw error;
            }

            await user.getIdToken(true); // refresh to pick up the CUSTOMER role

            this.isComplete.set(true);
            this.successMessage.set(
                'Your account has been created. Redirecting you now…'
            );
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
            this.errorMessage.set(this.firebaseMessage(error.code));
        } else if (error instanceof HttpErrorResponse) {
            this.errorMessage.set(this.serverMessage(error.status));
        } else {
            this.errorMessage.set('Something went wrong. Please try again.');
        }
    }

    private firebaseMessage(code: string): string {
        switch (code) {
            case 'auth/email-already-in-use':
                return 'An account with this email already exists. Try logging in instead.';
            case 'auth/invalid-email':
                return 'Please enter a valid email address.';
            case 'auth/weak-password':
                return 'Your password must have at least 8 characters, 1 uppercase letter, 1 lowercase letter and 1 number.';
            case 'auth/network-request-failed':
                return 'Network error. Please check your connection and try again.';
            case 'auth/too-many-requests':
                return 'Too many attempts. Please wait a moment and try again.';
            default:
                return 'Unable to create your account. Please try again.';
        }
    }

    private serverMessage(status: number): string {
        switch (status) {
            case 0:
                return 'We could not reach the server. Please try again.';
            case 400:
                return 'Some of the information you entered is not valid. Please check the form.';
            case 401:
                return 'We could not verify your account. Please try again.';
            case 403:
                return 'This account cannot be registered as a customer.';
            case 503:
                return 'We could not finish setting up your account. Please try again in a moment.';
            default:
                return 'Something went wrong on our side. Please try again later.';
        }
    }

    //     try {
    //         if (this.password !== this.confirmPassword) {
    //             this.errorMessage.set('Passwords do not match.');
    //             return;
    //         }

    //         const email = this.email.trim();
    //         const currentUser = this.authService.getCurrentUser();

    //         // Reuse the signed-in account if profile registration is being retried.
    //         if (!currentUser || currentUser.email?.toLowerCase() !== email.toLowerCase()) {
    //             await this.authService.createUserWithEmailAndPassword(
    //                 email,
    //                 this.password
    //             );
    //         }

    //         const user = this.authService.getCurrentUser();

    //         if (!user) {
    //             throw new Error('Firebase account was not available after registration.');
    //         }

    //         await firstValueFrom(
    //             this.http.post<void>('/api/customers/register', {
    //                 firstName: this.firstName.trim(),
    //                 lastName: this.lastName.trim(),
    //                 phoneNumber: this.phoneNumber.trim()
    //             })
    //         );

    //         await user.getIdToken(true);
    //         await this.router.navigate(['/']);
    //     } catch (error) {
    //         this.handleError(error);
    //     } finally {
    //         this.isLoading.set(false);
    //     }
    // }

    // private handleError(error: unknown): void {
    //     if (error instanceof FirebaseError) {
    //         switch (error.code) {
    //             case 'auth/email-already-in-use':
    //                 this.errorMessage.set('This email is already registered.');
    //                 break;

    //             case 'auth/invalid-email':
    //                 this.errorMessage.set('Please enter a valid email address.');
    //                 break;

    //             case 'auth/weak-password':
    //                 this.errorMessage.set(
    //                     'Your password must be 8 characters and have 1 uppercase, 1 lowercase and 1 number'
    //                 );
    //                 break;

    //             case 'auth/network-request-failed':
    //                 this.errorMessage.set('Network error. Please try again.');
    //                 break;

    //             default:
    //                 this.errorMessage.set(
    //                     'Unable to create your account. Please try again.'
    //                 );
    //         }
    //     } else {
    //         this.errorMessage.set(
    //             'Your account may have been created, but customer profile setup failed. Please try again.'
    //         );
    //     }
    }

// export class Registration {
//     private readonly authService = inject(AuthService);
//     private readonly router = inject(Router);

//     readonly errorMessage = signal('');
//     readonly isLoading = signal(false);
//     private readonly http = inject(HttpClient);

//     firstName = '';
//     lastName = '';
//     email = '';
//     phoneNumber = '';
//     password = '';
//     confirmPassword = '';

// async registration(): Promise<void> {
//     if (this.isLoading()) {
//         return;
//     }

//     this.errorMessage.set('');
//     this.isLoading.set(true);

//     try {
//         if (this.password !== this.confirmPassword) {
//             this.errorMessage.set('Passwords do not match.');
//             return;
//         }

//         await this.authService.createUserWithEmailAndPassword(
//             this.email.trim(),
//             this.password
//         );

//         await this.router.navigate(['/']);

//     } catch (error) {
//         this.handleError(error);
//     } finally {
//         this.isLoading.set(false);
//     }

//     await firstValueFrom(
//         this.http.post('/api/customers/register', {
//             firstName: this.firstName.trim(),
//             lastName: this.lastName.trim(),
//             phoneNumber: this.phoneNumber.trim()
//         })
//     );
//     await user.getIdToken(true); // Refresh to pick up the CUSTOMER claim
//     await this.router.navigate(['/']);

    
// }
// private handleError(error: unknown): void {
//     if (error instanceof FirebaseError) {
//         switch (error.code) {
//             case 'auth/email-already-in-use':
//                 this.errorMessage.set('This email is already registered.');
//                 break;

//             case 'auth/invalid-email':
//                 this.errorMessage.set('Please enter a valid email address.');
//                 break;

//             case 'auth/weak-password':
//                 this.errorMessage.set('Your password must be 8 characters and have 1 uppercase, 1 lowercase and 1 number');
//                 break;

//             case 'auth/network-request-failed':
//                 this.errorMessage.set('Network error. Please try again.');
//                 break;

//             default:
//                 this.errorMessage.set('Unable to create your account. Please try again.');
//         }
//     } else {
//         this.errorMessage.set('An unexpected error occurred.');
//     }
// }

// }