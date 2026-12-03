import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../auth/auth';
import { AuthorizationService } from '../../auth/authorization.service';
import { Role } from '../../auth/role';

interface NavigationItem {
    label: string;
    labelFr: string;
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

    readonly language = signal<'EN' | 'FR'>('EN');
    readonly menuOpen = signal(false);
    readonly logoutError = signal('');

    readonly role = computed(
        () => this.authorizationService.user()?.role
    );

    readonly portalTitle = computed(() => {
        const french = this.language() === 'FR';

        switch (this.role()) {
            case Role.CUSTOMER:
                return french ? 'PORTAIL CLIENT' : 'CUSTOMER PORTAL';

            case Role.EMPLOYEE:
                return french ? 'PORTAIL EMPLOYÉ' : 'EMPLOYEE PORTAL';

            case Role.OWNER:
                return french ? 'PORTAIL PROPRIÉTAIRE' : 'OWNER PORTAL';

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
                        labelFr: 'Accueil',
                        path: '/'
                    },
                    {
                        label: 'My Appointments',
                        labelFr: 'Mes rendez-vous',
                        path: '/customer-portal'
                    },
                    {
                        label: 'Book an Appointment',
                        labelFr: 'Prendre rendez-vous',
                        path: '/customer-portal/booking'
                    }
                ];

            case Role.EMPLOYEE:
                return [
                    {
                        label: 'Dashboard',
                        labelFr: 'Tableau de bord',
                        path: '/employee-portal'
                    },
                    {
                        label: 'Work Schedule',
                        labelFr: 'Horaire de travail',
                        path: '/employee-portal/schedule'
                    },
                    {
                        label: 'Appointments',
                        labelFr: 'Rendez-vous',
                        path: '/employee-portal/appointments'
                    }
                ];

            case Role.OWNER:
                return [
                    {
                        label: 'Dashboard',
                        labelFr: 'Tableau de bord',
                        path: '/owner-portal'
                    },
                    {
                        label: 'Appointments',
                        labelFr: 'Rendez-vous',
                        path: '/owner-portal/appointments'
                    },
                    {
                        label: 'Work Schedule',
                        labelFr: 'Horaire de travail',
                        path: '/employee-portal/schedule'
                    },
                    {
                        label: 'Employees',
                        labelFr: 'Employés',
                        path: '/owner-portal/employees'
                    },
                    {
                        label: 'Services',
                        labelFr: 'Services',
                        path: '/owner-portal/services'
                    },
                    {
                        label: 'Reports',
                        labelFr: 'Rapports',
                        path: '/owner-portal/reports'
                    }
                ];

            default:
                return [];
        }
    });

    setLanguage(language: 'EN' | 'FR'): void {
        this.language.set(language);
    }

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
                this.language() === 'FR'
                    ? 'Impossible de se déconnecter. Réessayez.'
                    : 'Unable to sign out. Please try again.'
            );
        }
    }
}
