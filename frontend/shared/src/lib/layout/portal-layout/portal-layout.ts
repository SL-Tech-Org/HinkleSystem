import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../auth/auth';
import { AuthorizationService } from '../../auth/authorization.service';
import { Role } from '../../auth/role';
import { LanguageSwitch } from '../../i18n/language-switch';
import { LanguageService, MessageKey } from '../../i18n/language.service';

interface NavigationItem {
    label: string;
    path: string;
}

@Component({
    selector: 'lib-portal-layout',
    imports: [LanguageSwitch, RouterLink, RouterLinkActive, RouterOutlet],
    templateUrl: './portal-layout.html',
    styleUrl: './portal-layout.css'
})
export class PortalLayout {
    private readonly i18n = inject(LanguageService);
    private readonly authService = inject(AuthService);
    private readonly authorizationService = inject(AuthorizationService);
    private readonly router = inject(Router);

    readonly text = this.i18n.text;
    readonly menuOpen = signal(false);
    private readonly logoutErrorKey = signal<MessageKey | null>(null);
    readonly logoutError = this.i18n.message(this.logoutErrorKey);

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
        // const items: NavigationItem[] = [{ label: this.text().dashboard, path: this.dashboardPath() }];
        // if (role === Role.OWNER) {
        //     items.push(
        //         { label: this.text().services, path: '/owner-portal/services' },
        //     );
        //     items.push({
        //         label: this.text().employees,
        //         path: '/owner-portal/employees'
        //     });
        // }
        const dashboardPath = this.dashboardPath();
        const items: NavigationItem[] = [
            { label: this.text().dashboard, path: dashboardPath },
            { label: this.text().schedule.title, path: `${dashboardPath}/schedule` }
        ];

        if (role === Role.OWNER) {
            items.push({ label: this.text().services, path: '/owner-portal/services' });
            items.push({label: this.text().employees,path: '/owner-portal/employees'});
        }

        return items;
    });

    toggleMenu(): void {
        this.menuOpen.update(open => !open);
    }

    closeMenu(): void {
        this.menuOpen.set(false);
    }

    async logout(): Promise<void> {
        this.logoutErrorKey.set(null);

        try {
            await this.authService.logout();

            this.authorizationService.clear();
            this.closeMenu();

            await this.router.navigate(['/']);
        } catch {
            this.logoutErrorKey.set('logoutFailed');
        }
    }
<<<<<<< HEAD

}
=======
}
>>>>>>> 2be0fe7ba5f3deba74aca47d964ac16dd56199b5
