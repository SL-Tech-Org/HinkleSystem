import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from 'shared';

@Component({
    selector: 'app-navbar',
    imports: [RouterLink, RouterLinkActive],
    templateUrl: './navbar.html',
    styleUrl: './navbar.css'
})
export class Navbar {

    private readonly authService = inject(AuthService);
    private readonly router = inject(Router);

    readonly user = this.authService.user;
    readonly isAuthReady = this.authService.isAuthReady;

    isMenuOpen = false;
    logoutError = '';

    toggleMenu(): void {
        this.isMenuOpen = !this.isMenuOpen;
    }

    async logout(): Promise<void> {
        this.logoutError = '';

        try {
            await this.authService.logout();

            this.isMenuOpen = false;

            await this.router.navigate(['/']);
        } catch {
            this.logoutError =
                'Unable to sign out. Please try again.';
        }
    }
}