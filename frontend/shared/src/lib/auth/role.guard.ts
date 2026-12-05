import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth';
import { AuthorizationService } from './authorization.service';
import { Role } from './role';

export const roleGuard: CanActivateFn = async (route, state) => {

    const router = inject(Router);
    const authService = inject(AuthService);
    const authorizationService = inject(AuthorizationService);

    await authService.waitForAuth();

    if (!authService.getCurrentUser()) {
        return router.createUrlTree(['/login'], {
            queryParams: {
                returnUrl: state.url
            }
        });
    }

    try {
        const user = await authorizationService.loadCurrentUser();

        const allowedRoles: Role[] = route.data['roles'] ?? [];

        if (
            user &&
            allowedRoles.length > 0 &&
            authorizationService.hasAnyRole(allowedRoles)
        ) {
            return true;
        }

        return router.createUrlTree(['/access-denied']);

    } catch {
        return router.createUrlTree(['/access-denied']);
    }
};
