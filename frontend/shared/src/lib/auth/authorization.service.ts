import { Injectable, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import { AuthService } from './auth';
import { Role, CurrentUserResponse } from './role';

@Injectable({
    providedIn: 'root'
})
export class AuthorizationService {

    private readonly http = inject(HttpClient);
    private readonly authService = inject(AuthService);

    private readonly currentUser =
        signal<CurrentUserResponse | null>(null);

    readonly user = this.currentUser.asReadonly();

    constructor() {
        effect(() => {
            const firebaseUser = this.authService.user();
            const authorizedUser = this.currentUser();

            if (!firebaseUser || (authorizedUser && authorizedUser.firebaseUid !== firebaseUser.uid)) {
                this.clear();
            }
        });
    }

    async loadCurrentUser(): Promise<CurrentUserResponse | null> {
        this.clear();

        await this.authService.waitForAuth();

        const firebaseUser = this.authService.getCurrentUser();

        if (!firebaseUser) {
            return null;
        }

        const user = await firstValueFrom(
            this.http.get<CurrentUserResponse>(
                '/api/auth/current-user'
            )
        );

        if (
            this.authService.getCurrentUser()?.uid !== user.firebaseUid
        ) {
            return null;
        }

        this.currentUser.set(user);

        return user;
    }

    hasRole(requiredRole: Role): boolean {
        const user = this.currentUser();

        if (
            !user ||
            this.authService.getCurrentUser()?.uid !== user.firebaseUid
        ) {
            return false;
        }

        return user.role === requiredRole ||
            (
                user.role === Role.OWNER &&
                requiredRole === Role.EMPLOYEE
            );
    }

    hasAnyRole(roles: Role[]): boolean {
        return roles.some(role => this.hasRole(role));
    }

    clear(): void {
        this.currentUser.set(null);
    }
}
