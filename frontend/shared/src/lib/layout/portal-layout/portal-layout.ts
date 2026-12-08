import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../auth/auth';
import { AuthorizationService } from '../../auth/authorization.service';
import { Role } from '../../auth/role';

interface NavigationItem {
    label: string;
    path: string;
}

@Component({
    selector: 'lib-portal-layout',
    imports: [RouterLink, RouterLinkActive, RouterOutlet],
    templateUrl: './portal-layout.html',
    styleUrl: './portal-layout.css'
})
export class PortalLayout {
    private readonly authService = inject(AuthService);
    private readonly authorizationService = inject(AuthorizationService);
    private readonly router = inject(Router);

    readonly menuOpen = signal(false);
    readonly logoutError = signal('');

    readonly role = computed(() => this.authorizationService.user()?.role);

    readonly dashboardPath = computed(() => {
        switch (this.role()) {
            case Role.EMPLOYEE:
                return '/employee-portal';
            case Role.OWNER:
                return '/owner-portal';
            default:
                return '/';
        }
    });

    readonly navigationItems = computed<NavigationItem[]>(() => {
        const role = this.role();
        if (role !== Role.EMPLOYEE && role !== Role.OWNER) {
            return [];
        }

        // Add business navigation only when its page is implemented.
        const items: NavigationItem[] = [{ label: 'Dashboard', path: this.dashboardPath() }];
        if (role === Role.OWNER) items.push({ label: 'Services', path: '/owner-portal/services' });
        return items;
    });

    toggleMenu(): void {
        this.menuOpen.update((open) => !open);
    }

    closeMenu(): void {
        this.menuOpen.set(false);
    }

    async logout(): Promise<void> {
        this.logoutError.set('');

        try {
            await this.authService.logout();

            this.authorizationService.clear();
            this.closeMenu();

            await this.router.navigate(['/']);
        } catch {
            this.logoutError.set('Unable to sign out. Please try again.');
        }
    }
}
