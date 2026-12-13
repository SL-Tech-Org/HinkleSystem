import { LanguageService } from '../../i18n/language.service';
import { Component, inject, computed } from '@angular/core';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { AuthService } from '../../auth/auth';
import { AuthorizationService } from '../../auth/authorization.service';
import { Role } from '../../auth/role';

@Component({
    selector: 'lib-public-footer',
    imports: [RouterLink],
    templateUrl: './public-footer.html',
    styleUrl: './public-footer.css'
})
export class PublicFooter {
    readonly text = inject(LanguageService).text;

    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly authService = inject(AuthService);
    private readonly authorizationService = inject(AuthorizationService);

    readonly publicHomeUrl =
        this.route.snapshot.data['publicHomeUrl'] as string | undefined;

    readonly currentYear = new Date().getFullYear();

    canShowAppointments(): boolean {
        return this.authService.isAuthReady()
            && !!this.authService.user()
            && !this.publicHomeUrl
            && this.authorizationService.user()?.role === Role.CUSTOMER
            && this.router.config.some(route =>
                route.path === 'customer-portal'
                && route.children?.some(child => child.path === 'appointments'));
    }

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
}
