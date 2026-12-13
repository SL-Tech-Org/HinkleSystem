import { LanguageService, MessageKey } from '../../i18n/language.service';
import { LanguageSwitch } from '../../i18n/language-switch';
import { Component, inject, signal, computed, effect } from '@angular/core';
import {
    ActivatedRoute,
    Router,
    RouterLink,
    RouterLinkActive
} from '@angular/router';

import { AuthService } from '../../auth/auth';
import { AuthorizationService } from '../../auth/authorization.service';
import { Role } from '../../auth/role';

@Component({
    selector: 'lib-public-navbar',
    imports: [LanguageSwitch, RouterLink, RouterLinkActive],
    templateUrl: './public-navbar.html',
    styleUrl: './public-navbar.css'
})
export class PublicNavbar {
    private readonly i18n = inject(LanguageService);
    readonly text = this.i18n.text;

    private readonly authService = inject(AuthService);
    private readonly authorizationService = inject(AuthorizationService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);

    readonly user = this.authService.user;
    readonly isAuthReady = this.authService.isAuthReady;

    readonly menuOpen = signal(false);
    readonly accountOpen = signal(false);
    private readonly logoutErrorKey = signal<MessageKey | null>(null);
    readonly logoutError = this.i18n.message(this.logoutErrorKey);

    readonly publicHomeUrl =
        this.route.snapshot.data['publicHomeUrl'] as string | undefined;

    private readonly loadCustomerRole = effect(() => {
        const authenticated = this.isAuthReady() && !!this.user();

        if (!authenticated || !this.hasCustomerNavigationRoute()) {
            return;
        }

        if (!this.authorizationService.user()) {
            void this.authorizationService.loadCurrentUser().catch(() => {
                // Keep the customer-only navigation hidden until the role is verified.
            });
        }
    });

    readonly navigation = computed(() => [
        { label: this.text().home, path: '/' },
        { label: this.text().services, path: '/services' },
        { label: this.text().about, path: '/about' },
        { label: this.text().contact, path: '/contact' }
    ]);

    hasRoute(path: string): boolean {
        return this.router.config.some(
            route => route.path === path.replace(/^\//, '')
        );
    }

    toggleMenu(): void {
        this.menuOpen.update(open => !open);
    }

    hasVehicleRoute(): boolean {
        return !this.publicHomeUrl && this.router.config.some(route =>
            route.path === 'customer-portal' && route.children?.some(child => child.path === 'vehicles'));
    }

    canShowVehicles(): boolean {
        return this.hasVehicleRoute() && this.authorizationService.user()?.role === Role.CUSTOMER;
    }

    canShowAppointments(): boolean {
        return this.hasAppointmentsRoute()
            && this.authorizationService.user()?.role === Role.CUSTOMER;
    }

    private hasAppointmentsRoute(): boolean {
        return !this.publicHomeUrl && this.router.config.some(route =>
            route.path === 'customer-portal'
            && route.children?.some(child => child.path === 'appointments'));
    }

    private hasCustomerNavigationRoute(): boolean {
        return this.hasAppointmentsRoute() || this.hasVehicleRoute();
    }

    toggleAccount(): void {
        this.accountOpen.update(open => !open);
    }

    closeAccount(): void {
        this.accountOpen.set(false);
    }

    closeMenu(): void {
        this.menuOpen.set(false);
    }

    async logout(): Promise<void> {
        this.logoutErrorKey.set(null);

        try {
            await this.authService.logout();

            this.authorizationService.clear();
            this.accountOpen.set(false);
            this.closeMenu();

            await this.router.navigate(
                [this.publicHomeUrl ? '/login' : '/']
            );

        } catch {
            this.logoutErrorKey.set('logoutFailed');
        }
    }
}
