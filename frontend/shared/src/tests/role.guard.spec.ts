import { TestBed } from '@angular/core/testing';

import {
    Router,
    RouterStateSnapshot,
    provideRouter
} from '@angular/router';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { AuthService } from '../lib/auth/auth';
import { AuthorizationService } from '../lib/auth/authorization.service';
import { roleGuard } from '../lib/auth/role.guard';
import { Role } from '../lib/auth/role';

describe('RoleGuard', () => {

    let router: Router;

    const authServiceMock = {
        waitForAuth: vi.fn(),
        getCurrentUser: vi.fn()
    };

    const authorizationServiceMock = {
        loadCurrentUser: vi.fn(),
        hasAnyRole: vi.fn()
    };

    beforeEach(() => {

        vi.resetAllMocks();

        authServiceMock.waitForAuth.mockResolvedValue(undefined);

        TestBed.configureTestingModule({
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: authServiceMock
                },
                {
                    provide: AuthorizationService,
                    useValue: authorizationServiceMock
                }
            ]
        });

        router = TestBed.inject(Router);
    });

    function runGuard(
        roles: Role[],
        url = '/protected'
    ) {

        const route = router.routerState.snapshot.root;
        route.data = { roles };

        const state = {
            url
        } as RouterStateSnapshot;

        return TestBed.runInInjectionContext(
            () => roleGuard(route, state)
        );
    }

    function authenticate(role: Role): void {

        authServiceMock.getCurrentUser.mockReturnValue({
            uid: 'test-uid'
        });

        authorizationServiceMock.loadCurrentUser.mockResolvedValue({
            firebaseUid: 'test-uid',
            role
        });

        authorizationServiceMock.hasAnyRole.mockImplementation(
            (allowedRoles: Role[]) =>
                allowedRoles.includes(role) ||
                (
                    role === Role.OWNER &&
                    allowedRoles.includes(Role.EMPLOYEE)
                )
        );
    }

    it('should redirect a guest to login', async () => {

        authServiceMock.getCurrentUser.mockReturnValue(null);

        const result = await runGuard(
            [Role.CUSTOMER],
            '/customer-portal'
        );

        expect(result).toEqual(
            router.createUrlTree(['/login'], {
                queryParams: {
                    returnUrl: '/customer-portal'
                }
            })
        );

        expect(
            authorizationServiceMock.loadCurrentUser
        ).not.toHaveBeenCalled();
    });

    it.each([
        Role.CUSTOMER,
        Role.EMPLOYEE,
        Role.OWNER
    ])('should allow an authorized %s', async (role) => {

        authenticate(role);

        expect(await runGuard([role])).toBe(true);
    });

    it('should allow an owner to access employee routes', async () => {

        authenticate(Role.OWNER);

        expect(
            await runGuard([Role.EMPLOYEE])
        ).toBe(true);
    });

    it('should deny an employee access to owner routes', async () => {

        authenticate(Role.EMPLOYEE);

        const result = await runGuard([Role.OWNER]);

        expect(result).toEqual(
            router.createUrlTree(['/access-denied'])
        );
    });

    it('should deny a customer access to employee routes', async () => {

        authenticate(Role.CUSTOMER);

        const result = await runGuard([Role.EMPLOYEE]);

        expect(result).toEqual(
            router.createUrlTree(['/access-denied'])
        );
    });

    it('should deny an owner access to customer-only routes', async () => {

        authenticate(Role.OWNER);

        const result = await runGuard([Role.CUSTOMER]);

        expect(result).toEqual(
            router.createUrlTree(['/access-denied'])
        );
    });

    it('should support multiple permitted roles', async () => {

        authenticate(Role.EMPLOYEE);

        expect(
            await runGuard([
                Role.EMPLOYEE,
                Role.OWNER
            ])
        ).toBe(true);
    });

    it('should deny access when no roles are configured', async () => {

        authenticate(Role.OWNER);

        const result = await runGuard([]);

        expect(result).toEqual(
            router.createUrlTree(['/access-denied'])
        );
    });

    it('should deny access when authorization returns null', async () => {

        authenticate(Role.CUSTOMER);

        authorizationServiceMock.loadCurrentUser
            .mockResolvedValue(null);

        const result = await runGuard([Role.CUSTOMER]);

        expect(result).toEqual(
            router.createUrlTree(['/access-denied'])
        );
    });

    it('should deny access when backend verification fails', async () => {

        authenticate(Role.OWNER);

        authorizationServiceMock.loadCurrentUser
            .mockRejectedValue(new Error('Backend unavailable'));

        const result = await runGuard([Role.OWNER]);

        expect(result).toEqual(
            router.createUrlTree(['/access-denied'])
        );
    });

    it('should wait for Firebase initialization', async () => {

        authenticate(Role.CUSTOMER);

        await runGuard([Role.CUSTOMER]);

        expect(
            authServiceMock.waitForAuth
        ).toHaveBeenCalledOnce();
    });

    it('denies access when the route omits roles entirely', async () => {
        authenticate(Role.CUSTOMER);
        const route = router.routerState.snapshot.root;
        route.data = {};

        const result = await TestBed.runInInjectionContext(
            () => roleGuard(route, { url: '/protected' } as RouterStateSnapshot),
        );

        expect(result).toEqual(router.createUrlTree(['/access-denied']));
        expect(authorizationServiceMock.hasAnyRole).not.toHaveBeenCalled();
    });

});
