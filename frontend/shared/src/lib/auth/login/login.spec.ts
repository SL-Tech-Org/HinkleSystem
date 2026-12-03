import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { FirebaseError } from 'firebase/app';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { Login } from './login';
import { AuthService } from '../auth';
import { AuthorizationService } from '../authorization.service';
import { Role } from '../role';

describe('Login role-based redirection', () => {

    let component: Login;

    const authServiceMock = {
        login: vi.fn(),
        logout: vi.fn(),
        getCurrentUser: vi.fn()
    };

    const authorizationServiceMock = {
        loadCurrentUser: vi.fn(),
        clear: vi.fn()
    };

    const routerMock = {
        config: ['customer-portal', 'employee-portal', 'owner-portal'].map(path => ({ path })),
        navigateByUrl: vi.fn()
    };

    const routeMock = {
        snapshot: {
            queryParamMap: { get: () => null },
            data: {
                portalType: 'CUSTOMER'
            }
        }
    };

    beforeEach(() => {

        vi.resetAllMocks();

        routeMock.snapshot.data.portalType = 'CUSTOMER';

        authServiceMock.login.mockResolvedValue({
            uid: 'test-uid'
        });

        authServiceMock.logout.mockResolvedValue(undefined);

        authServiceMock.getCurrentUser.mockReturnValue({
            uid: 'test-uid'
        });

        routerMock.navigateByUrl.mockResolvedValue(true);

        TestBed.configureTestingModule({
            providers: [
                {
                    provide: AuthService,
                    useValue: authServiceMock
                },
                {
                    provide: AuthorizationService,
                    useValue: authorizationServiceMock
                },
                {
                    provide: Router,
                    useValue: routerMock
                },
                {
                    provide: ActivatedRoute,
                    useValue: routeMock
                }
            ]
        });

        component = TestBed.runInInjectionContext(
            () => new Login()
        );

        component.email = 'test@example.com';
        component.password = 'test-password';
    });

    function authorize(role: Role): void {

        authorizationServiceMock.loadCurrentUser
            .mockResolvedValue({
                firebaseUid: 'test-uid',
                role
            });
    }

    it('should create the login component', () => {
        expect(component).toBeTruthy();
    });

    it('should redirect customers to the customer portal', async () => {

        authorize(Role.CUSTOMER);

        await component.login();

        expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/customer-portal');
    });

    it('should redirect employees to the employee portal', async () => {

        routeMock.snapshot.data.portalType = 'STAFF';

        authorize(Role.EMPLOYEE);

        await component.login();

        expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/employee-portal');
    });

    it('should redirect owners to the owner portal', async () => {

        routeMock.snapshot.data.portalType = 'STAFF';

        authorize(Role.OWNER);

        await component.login();

        expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/owner-portal');
    });

    it('should reject customers using the staff portal', async () => {

        routeMock.snapshot.data.portalType = 'STAFF';

        authorize(Role.CUSTOMER);

        await component.login();

        expect(authServiceMock.logout).toHaveBeenCalled();

        expect(
            authorizationServiceMock.clear
        ).toHaveBeenCalled();

        expect(routerMock.navigateByUrl).not.toHaveBeenCalled();

        expect(component.errorMessage()).toContain(
            'cannot access this portal'
        );
    });

    it.each([
        Role.EMPLOYEE,
        Role.OWNER
    ])('should reject a %s using the customer portal', async (role) => {

        routeMock.snapshot.data.portalType = 'CUSTOMER';

        authorize(role);

        await component.login();

        expect(authServiceMock.logout).toHaveBeenCalled();

        expect(
            authorizationServiceMock.clear
        ).toHaveBeenCalled();

        expect(routerMock.navigateByUrl).not.toHaveBeenCalled();

        expect(component.errorMessage()).toContain(
            'cannot access this portal'
        );
    });

    it('should reject a user without verified permissions', async () => {

        authorizationServiceMock.loadCurrentUser
            .mockResolvedValue(null);

        await component.login();

        expect(authServiceMock.logout).toHaveBeenCalled();

        expect(
            authorizationServiceMock.clear
        ).toHaveBeenCalled();

        expect(routerMock.navigateByUrl).not.toHaveBeenCalled();

        expect(component.errorMessage()).toContain(
            'Unable to verify'
        );
    });

    it('should handle invalid Firebase credentials', async () => {

        authServiceMock.getCurrentUser.mockReturnValue(null);

        authServiceMock.login.mockRejectedValue(
            new FirebaseError(
                'auth/invalid-credential',
                'Invalid credentials'
            )
        );

        await component.login();

        expect(component.errorMessage()).toContain(
            'Invalid email or password'
        );

        expect(
            authorizationServiceMock.loadCurrentUser
        ).not.toHaveBeenCalled();

        expect(routerMock.navigateByUrl).not.toHaveBeenCalled();

        expect(component.isLoading()).toBe(false);
    });

    it('should handle backend authorization failures', async () => {

        authorizationServiceMock.loadCurrentUser
            .mockRejectedValue(
                new Error('Backend unavailable')
            );

        await component.login();

        expect(authServiceMock.logout).toHaveBeenCalled();

        expect(
            authorizationServiceMock.clear
        ).toHaveBeenCalled();

        expect(routerMock.navigateByUrl).not.toHaveBeenCalled();

        expect(component.errorMessage()).not.toBe('');

        expect(component.isLoading()).toBe(false);
    });

    it('should trim the email before signing in', async () => {

        authorize(Role.CUSTOMER);

        component.email = '  test@example.com  ';

        await component.login();

        expect(authServiceMock.login).toHaveBeenCalledWith(
            'test@example.com',
            'test-password',
            false
        );
    });

    it('should preserve the remember-me preference', async () => {

        authorize(Role.CUSTOMER);

        component.rememberMe = true;

        await component.login();

        expect(authServiceMock.login).toHaveBeenCalledWith(
            'test@example.com',
            'test-password',
            true
        );
    });

    it('should clear the password after successful authentication', async () => {

        authorize(Role.CUSTOMER);

        await component.login();

        expect(component.password).toBe('');
    });

    it('should prevent duplicate login submissions', async () => {

        component.isLoading.set(true);

        await component.login();

        expect(authServiceMock.login).not.toHaveBeenCalled();
    });

    it('should reset the loading state after login', async () => {

        authorize(Role.CUSTOMER);

        await component.login();

        expect(component.isLoading()).toBe(false);
    });

    it('should toggle password visibility', () => {

        expect(component.showPassword).toBe(false);

        component.togglePasswordVisibility();

        expect(component.showPassword).toBe(true);

        component.togglePasswordVisibility();

        expect(component.showPassword).toBe(false);
    });
});
