import { Component, inject, signal } from '@angular/core';
import {
    ActivatedRoute,
    Router,
    RouterLink,
    RouterLinkActive
} from '@angular/router';

import { AuthService } from '../../auth/auth';
import { AuthorizationService } from '../../auth/authorization.service';
import { portalPaths } from '../../auth/role';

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

    readonly language = signal<'EN' | 'FR'>('EN');
    readonly menuOpen = signal(false);
    readonly accountOpen = signal(false);
    readonly logoutError = signal('');

    readonly publicHomeUrl =
        this.route.snapshot.data['publicHomeUrl'] as string | undefined;

    readonly navigation = [
        { label: 'Home', labelFr: 'Accueil', path: '/' },
        { label: 'Services', labelFr: 'Services', path: '/services' },
        { label: 'About', labelFr: 'À propos', path: '/about' },
        { label: 'Contact', labelFr: 'Contact', path: '/contact' }
    ];

    hasRoute(path: string): boolean {
        return this.router.config.some(
            route => route.path === path.replace(/^\//, '')
        );
    }

    setLanguage(language: 'EN' | 'FR'): void {
        this.language.set(language);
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

    async openAccount(): Promise<void> {
        this.accountOpen.set(false);
        this.closeMenu();

        try {
            const user = await this.authorizationService.loadCurrentUser();
            if (!user) {
                await this.router.navigate(['/login']);
                return;
            }

            const portalPath = portalPaths[user.role];
            await this.router.navigate([
                portalPath && this.hasRoute(portalPath) ? `/${portalPath}` : '/access-denied'
            ]);
        } catch {
            await this.router.navigate(['/access-denied']);
        }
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
