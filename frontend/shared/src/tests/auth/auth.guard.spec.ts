import { TestBed } from '@angular/core/testing';
import {
    Router,
    provideRouter,
    ActivatedRouteSnapshot,
    RouterStateSnapshot
} from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';

import { authGuard } from '../../lib/auth/auth.guard';
import { AuthService } from '../../lib/auth/auth';

describe('AuthGuard', () => {

    const mockAuthService = {
        waitForAuth: vi.fn().mockResolvedValue(undefined),
        getCurrentUser: vi.fn()
    };

    beforeEach(() => {
        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: mockAuthService
                }
            ]
        });
    });

    it('should allow authenticated users', async () => {
        // Arrange
        mockAuthService.getCurrentUser.mockReturnValue({
            uid: '123'
        });

        // Act
        const result = await TestBed.runInInjectionContext(() =>
            authGuard(
                {} as ActivatedRouteSnapshot,
                {} as RouterStateSnapshot
            )
        );

        // Assert
        expect(result).toBe(true);
    });

    it('should redirect unauthenticated users to login', async () => {
        // Arrange
        mockAuthService.getCurrentUser.mockReturnValue(null);
        const router = TestBed.inject(Router);

        // Act
        const result = await TestBed.runInInjectionContext(() =>
            authGuard(
                {} as ActivatedRouteSnapshot,
                {} as RouterStateSnapshot
            )
        );

        // Assert
        expect(result).toEqual(router.createUrlTree(['/login']));
    });
});