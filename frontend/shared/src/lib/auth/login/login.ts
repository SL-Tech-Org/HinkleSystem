import { LanguageService, MessageKey } from '../../i18n/language.service';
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
    private readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;
    private readonly authService = inject(AuthService);
    private readonly authorizationService = inject(AuthorizationService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);

    email = '';
    readonly password = signal('');
    showPassword = false;
    rememberMe = false;
    private readonly errorMessageKey = signal<MessageKey | null>(null);
    readonly errorMessage = this.i18n.message(this.errorMessageKey);
    readonly isLoading = signal(false);

    togglePasswordVisibility(): void {
        this.showPassword = !this.showPassword;
    }


    async login(): Promise<void> {

        if (this.isLoading()) {
            return;
        }

        this.errorMessageKey.set(null);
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

                this.errorMessageKey.set('permissions');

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

                this.errorMessageKey.set('wrongPortal');

                return;
            }

            await this.router.navigateByUrl(this.portalDestination(currentUser.role));

        } catch (error) {
            // A verified Firebase user may have lost the original registration tab
            // before /api/customers/register assigned the CUSTOMER claim.
            if (error instanceof HttpErrorResponse && error.status === 403
                && this.route.snapshot.data['portalType'] === 'CUSTOMER'
                && this.authService.getCurrentUser()) {
                try {
                    const user = this.authService.getCurrentUser()!;
                    await user.reload();
                    await this.router.navigate([
                        user.emailVerified ? '/complete-registration' : '/verify-email'
                    ]);
                    return;
                } catch {
                    // Fall through to the normal sign-in error if Firebase is unavailable.
                }
            }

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
            this.errorMessageKey.set('permissions');
            return;
        }

        if (error instanceof FirebaseError) {
            switch (error.code) {
                case 'auth/invalid-credential':
                case 'auth/user-not-found':
                case 'auth/wrong-password':
                case 'auth/invalid-email':
                    this.errorMessageKey.set('invalidCredentials');
                    break;

                case 'auth/too-many-requests':
                    this.errorMessageKey.set('loginAttempts');
                    break;

                case 'auth/network-request-failed':
                    this.errorMessageKey.set('networkError');
                    break;

                default:
                    this.errorMessageKey.set('loginFailed');
            }
        } else {
            this.errorMessageKey.set('unexpected');
        }
    }
}
