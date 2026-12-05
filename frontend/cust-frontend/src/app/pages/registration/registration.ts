import { Component, inject, signal } from '@angular/core';
import { PublicFooter, PublicNavbar } from 'shared';
import { Router } from '@angular/router';
import { AuthService } from 'shared';
import { FormsModule } from '@angular/forms';
import { FirebaseError } from 'firebase/app';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Component({
    selector: 'app-registration',
    imports: [PublicFooter,PublicNavbar,FormsModule],
    templateUrl: './registration.html',
    styleUrl: './registration.css'
})
export class Registration {
    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);
    private readonly http = inject(HttpClient);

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

            const email = this.email.trim();
            const currentUser = this.authService.getCurrentUser();

            // Reuse the signed-in account if profile registration is being retried.
            if (!currentUser || currentUser.email?.toLowerCase() !== email.toLowerCase()) {
                await this.authService.createUserWithEmailAndPassword(
                    email,
                    this.password
                );
            }

            const user = this.authService.getCurrentUser();

            if (!user) {
                throw new Error('Firebase account was not available after registration.');
            }

            await firstValueFrom(
                this.http.post<void>('/api/customers/register', {
                    firstName: this.firstName.trim(),
                    lastName: this.lastName.trim(),
                    phoneNumber: this.phoneNumber.trim()
                })
            );

            await user.getIdToken(true);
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
                    this.errorMessage.set(
                        'Your password must be 8 characters and have 1 uppercase, 1 lowercase and 1 number'
                    );
                    break;

                case 'auth/network-request-failed':
                    this.errorMessage.set('Network error. Please try again.');
                    break;

                default:
                    this.errorMessage.set(
                        'Unable to create your account. Please try again.'
                    );
            }
        } else {
            this.errorMessage.set(
                'Your account may have been created, but customer profile setup failed. Please try again.'
            );
        }
    }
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