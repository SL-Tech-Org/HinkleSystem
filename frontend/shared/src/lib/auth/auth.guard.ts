import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth';

export const authGuard: CanActivateFn = async () => {
    const router = inject(Router);
    const authService = inject(AuthService);

    await authService.waitForAuth();

    if (authService.getCurrentUser()) {
        return true;
    }

    return router.createUrlTree(['/login']);
};