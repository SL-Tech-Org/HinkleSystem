import { Component, inject, signal } from '@angular/core';
import {
    ActivatedRoute,
    Router,
    RouterLink,
    RouterLinkActive
} from '@angular/router';

import { AuthService } from '../../auth/auth';
import { AuthorizationService } from '../../auth/authorization.service';

@Component({
    selector: 'lib-public-navbar',
    imports: [RouterLink, RouterLinkActive],
    templateUrl: './public-navbar.html',
    styleUrl: './public-navbar.css'
})
export class PublicNavbar {

    private readonly authService = inject(AuthService);
    private readonly authorizationService = inject(AuthorizationService);
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);

    readonly user = this.authService.user;
    readonly isAuthReady = this.authService.isAuthReady;

    readonly menuOpen = signal(false);
    readonly accountOpen = signal(false);
    readonly logoutError = signal('');

    readonly publicHomeUrl =
        this.route.snapshot.data['publicHomeUrl'] as string | undefined;

    readonly navigation = [
        { label: 'Home', path: '/' },
        { label: 'Services', path: '/services' },
        { label: 'About', path: '/about' },
        { label: 'Contact', path: '/contact' }
    ];

    hasRoute(path: string): boolean {
        return this.router.config.some(
            route => route.path === path.replace(/^\//, '')
        );
    }

    toggleMenu(): void {
        this.menuOpen.update(open => !open);
    }

    toggleAccount(): void {
        this.accountOpen.update(open => !open);
    }

    closeMenu(): void {
        this.menuOpen.set(false);
    }

    async logout(): Promise<void> {
        this.logoutError.set('');

        try {
            await this.authService.logout();

            this.authorizationService.clear();
            this.accountOpen.set(false);
            this.closeMenu();

            await this.router.navigate(
                [this.publicHomeUrl ? '/login' : '/']
            );

        } catch {
            this.logoutError.set(
                'Unable to sign out. Please try again.'
            );
        }
    }
}
