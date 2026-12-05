import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, PRIMARY_OUTLET, Router, UrlTree } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import { AuthService } from '../auth';
import { AuthorizationService } from '../authorization.service';
import { Role, portalPaths } from '../role';
import { PublicFooter } from '../../layout/public-footer/public-footer';
import { PublicNavbar } from '../../layout/public-navbar/public-navbar';

@Component({
    selector: 'lib-login',
    imports: [FormsModule, PublicNavbar, PublicFooter],
    templateUrl: './login.html',
    styleUrl: './login.css'
})
export class Login {
    private readonly authService = inject(AuthService);
    private readonly authorizationService = inject(AuthorizationService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);

    email = '';
    readonly password = signal('');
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
                this.password(),
                this.rememberMe
            );

            this.password.set('');

            const currentUser =
                await this.authorizationService.loadCurrentUser();

            if (!currentUser) {
                await this.authService.logout();
                this.authorizationService.clear();

                this.errorMessage.set(
                    'Unable to verify your account permissions.'
                );

                return;
            }

            const portalType =
                this.route.snapshot.data['portalType'];

            const isCustomer = currentUser.role === Role.CUSTOMER;

            const isStaff =
                currentUser.role === Role.EMPLOYEE ||
                currentUser.role === Role.OWNER;

            const validPortal =
                (portalType === 'CUSTOMER' && isCustomer) ||
                (portalType === 'STAFF' && isStaff);

            if (!validPortal) {
                await this.authService.logout();
                this.authorizationService.clear();

                this.errorMessage.set(
                    'This account cannot access this portal. ' +
                    'Please use the appropriate sign-in page.'
                );

                return;
            }

            await this.router.navigateByUrl(this.portalDestination(currentUser.role));

        } catch (error) {

            if (this.authService.getCurrentUser()) {
                try {
                    await this.authService.logout();
                } catch {
                    // Report the original sign-in error.
                }
            }

            this.authorizationService.clear();
            this.handleError(error);

        } finally {
            this.isLoading.set(false);
        }
    }

    private portalDestination(role: Role): string | UrlTree {
        // Customers use the public website, not a separate portal layout.
        if (role === Role.CUSTOMER) {
            return '/';
        }

        const portalPath = portalPaths[role];
        if (!portalPath || !this.router.config.some(route => route.path === portalPath)) {
            return '/access-denied';
        }

        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        if (returnUrl?.startsWith('/') && !returnUrl.startsWith('//')) {
            const target = this.router.parseUrl(returnUrl);
            const [portal, page, ...remaining] = target.root.children[PRIMARY_OUTLET]?.segments ?? [];
            const targetRoute = this.router.config.find(route => route.path === portal?.path);
            const allowedRoles: Role[] = targetRoute?.data?.['roles'] ?? [];

            if (
                remaining.length === 0 &&
                (!page || targetRoute?.children?.some(child => child.path === page.path)) &&
                this.authorizationService.hasAnyRole(allowedRoles)
            ) {
                return target;
            }
        }

        return `/${portalPath}`;
    }

    private handleError(error: unknown): void {
        if (error instanceof HttpErrorResponse && error.status === 403) {
            this.errorMessage.set('Unable to verify your account permissions.');
            return;
        }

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
