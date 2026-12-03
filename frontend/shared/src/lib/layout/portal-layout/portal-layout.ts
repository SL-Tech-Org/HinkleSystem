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

    readonly role = computed(
        () => this.authorizationService.user()?.role
    );

    readonly portalTitle = computed(() => {
        switch (this.role()) {
            case Role.CUSTOMER:
                return 'CUSTOMER PORTAL';

            case Role.EMPLOYEE:
                return 'EMPLOYEE PORTAL';

            case Role.OWNER:
                return 'OWNER PORTAL';

            default:
                return '';
        }
    });

    readonly navigationItems = computed<NavigationItem[]>(() => {

        switch (this.role()) {

            case Role.CUSTOMER:
                return [
                    {
                        label: 'Home',
                        path: '/'
                    },
                    {
                        label: 'My Appointments',
                        path: '/customer-portal'
                    },
                    {
                        label: 'Book an Appointment',
                        path: '/customer-portal/booking'
                    }
                ];

            case Role.EMPLOYEE:
                return [
                    {
                        label: 'Dashboard',
                        path: '/employee-portal'
                    },
                    {
                        label: 'Work Schedule',
                        path: '/employee-portal/schedule'
                    },
                    {
                        label: 'Appointments',
                        path: '/employee-portal/appointments'
                    }
                ];

            case Role.OWNER:
                return [
                    {
                        label: 'Dashboard',
                        path: '/owner-portal'
                    },
                    {
                        label: 'Appointments',
                        path: '/owner-portal/appointments'
                    },
                    {
                        label: 'Work Schedule',
                        path: '/employee-portal/schedule'
                    },
                    {
                        label: 'Employees',
                        path: '/owner-portal/employees'
                    },
                    {
                        label: 'Services',
                        path: '/owner-portal/services'
                    },
                    {
                        label: 'Reports',
                        path: '/owner-portal/reports'
                    }
                ];

            default:
                return [];
        }
    });

    toggleMenu(): void {
        this.menuOpen.update(open => !open);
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
            this.logoutError.set(
                'Unable to sign out. Please try again.'
            );
        }
    }
}
