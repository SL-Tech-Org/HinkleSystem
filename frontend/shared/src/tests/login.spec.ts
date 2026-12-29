import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FirebaseError } from 'firebase/app';

import { Login } from '../lib/auth/login/login';
import { AuthService } from '../lib/auth/auth';
import { AuthorizationService } from '../lib/auth/authorization.service';
import { Role } from '../lib/auth/role';

describe('Login', () => {
    let component: Login;
    let fixture: ComponentFixture<Login>;
    let router: Router;
    let route: ActivatedRoute;

    const mockAuthService = {
        user: signal(null),
        isAuthReady: signal(true),
        login: vi.fn(),
        logout: vi.fn().mockResolvedValue(undefined),
        getCurrentUser: vi.fn()
    };
    const mockAuthorizationService = {
        clear: vi.fn(),
        hasAnyRole: vi.fn(),
        loadCurrentUser: vi.fn()
    };

    beforeEach(async () => {
        localStorage.setItem('hinkle.language', 'en');
        vi.restoreAllMocks();
        vi.resetAllMocks();
        mockAuthService.logout.mockResolvedValue(undefined);
        mockAuthService.getCurrentUser.mockReturnValue(null);

        await TestBed.configureTestingModule({
            imports: [Login],
            providers: [
                provideRouter([
                    { path: '', component: Login },
                    { path: 'customer-portal', data: { roles: [Role.CUSTOMER] }, children: [{ path: 'booking', component: Login }] },
                    { path: 'employee-portal', component: Login, data: { roles: [Role.EMPLOYEE] }, children: [{ path: 'schedule', component: Login }] },
                    { path: 'owner-portal', component: Login, data: { roles: [Role.OWNER] } }
                ]),
                {
                    provide: AuthService,
                    useValue: mockAuthService
                },
                {
                    provide: AuthorizationService,
                    useValue: mockAuthorizationService
                }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(Login);
        component = fixture.componentInstance;
        router = TestBed.inject(Router);
        route = TestBed.inject(ActivatedRoute);
        route.snapshot.data = { portalType: 'CUSTOMER' };

        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
        expect(fixture.nativeElement.querySelector('lib-public-navbar')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.login-page + lib-public-footer')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('.visual-logo')).toBeNull();
    });

    it('should toggle password visibility', () => {
        expect(component.showPassword).toBe(false);
        component.togglePasswordVisibility();

        expect(component.showPassword).toBe(true);

        component.togglePasswordVisibility();

        expect(component.showPassword).toBe(false);
    });

    it.each([
        { role: Role.CUSTOMER, portalType: 'CUSTOMER', destination: '/' },
        { role: Role.EMPLOYEE, portalType: 'STAFF', destination: '/employee-portal' },
        { role: Role.OWNER, portalType: 'STAFF', destination: '/owner-portal' }
    ])('should redirect a signed-in $role to $destination', async ({ role, portalType, destination }) => {
        route.snapshot.data = { portalType };
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockResolvedValue({ firebaseUid: '123', role });
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        await component.login();

        expect(navigate).toHaveBeenCalledWith(destination);
        expect(component.isLoading()).toBe(false);
    });

    it('returns a staff member to a permitted requested page', async () => {
        route.snapshot.data = { portalType: 'STAFF' };
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockResolvedValue({ firebaseUid: '123', role: Role.EMPLOYEE });
        mockAuthorizationService.hasAnyRole.mockReturnValue(true);
        vi.spyOn(route.snapshot.queryParamMap, 'get').mockReturnValue('/employee-portal/schedule?date=today');
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
        await component.login();
        expect(mockAuthorizationService.hasAnyRole).toHaveBeenCalledWith([Role.EMPLOYEE]);
        expect(navigate.mock.calls[0][0].toString()).toBe('/employee-portal/schedule?date=today');
    });

    it('returns customers to the public homepage even from a legacy protected URL', async () => {
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockResolvedValue({ firebaseUid: '123', role: Role.CUSTOMER });
        vi.spyOn(route.snapshot.queryParamMap, 'get').mockReturnValue('/customer-portal/booking');
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
        await component.login();
        expect(navigate).toHaveBeenCalledWith('/');
    });

    it('should sign out a customer who signs in through the staff app', async () => {
        route.snapshot.data = { portalType: 'STAFF' };
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockResolvedValue({ firebaseUid: '123', role: Role.CUSTOMER });
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        await component.login();

        expect(mockAuthService.logout).toHaveBeenCalled();
        expect(mockAuthorizationService.clear).toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
        expect(component.errorMessage()).toContain('This account cannot access this portal.');
    });

    it('should reject invalid credentials without authorization or navigation', async () => {
        mockAuthService.login.mockRejectedValue(
            new FirebaseError('auth/invalid-credential', '')
        );
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        await component.login();

        expect(component.errorMessage()).toBe('Invalid email or password. Please try again.');
        expect(mockAuthorizationService.loadCurrentUser).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
        expect(component.isLoading()).toBe(false);
    });

    it.each([
        ['auth/too-many-requests', 'Too many login attempts'],
        ['auth/network-request-failed', 'Network error'],
        ['auth/internal-error', 'Unable to sign in']
    ])('displays %s failures and a pending sign-in', async (code, message) => {
        component.isLoading.set(true);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.spinner')).toBeTruthy();
        component.isLoading.set(false);
        mockAuthService.login.mockRejectedValue(new FirebaseError(code, 'test'));
        await component.login();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(message);
    });

    it('denies a verified employee when the staff dashboard route is unavailable', async () => {
        route.snapshot.data = { portalType: 'STAFF' };
        router.resetConfig([]);
        mockAuthService.login.mockResolvedValue({uid: '123'});
        mockAuthorizationService.loadCurrentUser.mockResolvedValue({firebaseUid: '123', role: Role.EMPLOYEE});
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
        await component.login();
        expect(navigate).toHaveBeenCalledWith('/access-denied');
    });

    it.each([Role.EMPLOYEE, Role.OWNER])('should reject %s using the customer portal', async (role) => {
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockResolvedValue({ firebaseUid: '123', role });
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        await component.login();

        expect(mockAuthService.logout).toHaveBeenCalled();
        expect(mockAuthorizationService.clear).toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
        expect(component.errorMessage()).toContain('cannot access this portal');
    });

    it('should reject a user without verified permissions', async () => {
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockResolvedValue(null);
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        await component.login();

        expect(mockAuthService.logout).toHaveBeenCalled();
        expect(mockAuthorizationService.clear).toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
        expect(component.errorMessage()).toContain('Unable to verify');
    });

    it('should handle backend authorization failures', async () => {
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthService.getCurrentUser.mockReturnValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockRejectedValue(new Error('Backend unavailable'));
        const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

        await component.login();

        expect(mockAuthService.logout).toHaveBeenCalled();
        expect(mockAuthorizationService.clear).toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
        expect(component.errorMessage()).not.toBe('');
        expect(component.isLoading()).toBe(false);
    });

    it.each([false, true])('should trim email, preserve remember-me=%s and clear the password', async (rememberMe) => {
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        mockAuthorizationService.loadCurrentUser.mockResolvedValue({ firebaseUid: '123', role: Role.CUSTOMER });
        vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
        component.email = '  test@example.com  ';
        component.password.set('test-password');
        component.rememberMe = rememberMe;

        await component.login();

        expect(mockAuthService.login).toHaveBeenCalledWith('test@example.com', 'test-password', rememberMe);
        expect(component.password()).toBe('');
    });

    it('lets a verified but incomplete customer resume registration after sign-in', async () => {
        mockAuthService.login.mockResolvedValue({ uid: '123' });
        const user = { uid: '123', emailVerified: true, reload: vi.fn().mockResolvedValue(undefined) };
        mockAuthService.getCurrentUser.mockReturnValue(user);
        mockAuthorizationService.loadCurrentUser.mockRejectedValue(
            new HttpErrorResponse({ status: 403, statusText: 'Forbidden' })
        );
        const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

        await fixture.whenStable();
        const email: HTMLInputElement = fixture.nativeElement.querySelector('#email');
        const password: HTMLInputElement = fixture.nativeElement.querySelector('#password');
        email.value = 'test@example.com';
        email.dispatchEvent(new Event('input', { bubbles: true }));
        password.value = 'test-password';
        password.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(component.password()).toBe('test-password');

        const submit: HTMLButtonElement = fixture.nativeElement.querySelector('button[type=submit]');
        expect(submit.disabled).toBe(false);
        submit.click();
        await fixture.whenStable();
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.checkNoChanges();

        expect(mockAuthService.login).toHaveBeenCalledWith('test@example.com', 'test-password', false);
        expect(user.reload).toHaveBeenCalled();
        expect(mockAuthService.logout).not.toHaveBeenCalled();
        expect(navigate).toHaveBeenCalledWith(['/complete-registration']);
        expect(component.password()).toBe('');
        expect(password.value).toBe('');
        expect(component.isLoading()).toBe(false);
    });

    it('returns an unverified customer to email verification after sign-in', async () => {
        mockAuthService.login.mockResolvedValue({uid: '123'});
        const user = {uid: '123', emailVerified: false, reload: vi.fn().mockResolvedValue(undefined)};
        mockAuthService.getCurrentUser.mockReturnValue(user);
        mockAuthorizationService.loadCurrentUser.mockRejectedValue(
            new HttpErrorResponse({status: 403, statusText: 'Forbidden'})
        );
        const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
        await component.login();
        expect(navigate).toHaveBeenCalledWith(['/verify-email']);
        expect(mockAuthService.logout).not.toHaveBeenCalled();
    });

    it('should prevent duplicate login submissions', async () => {
        component.isLoading.set(true);

        await component.login();

        expect(mockAuthService.login).not.toHaveBeenCalled();
    });

    it('shows and hides the password through the visibility button', () => {
        const host = fixture.nativeElement as HTMLElement;
        const password = host.querySelector<HTMLInputElement>('#password')!;
        const toggle = host.querySelector<HTMLButtonElement>('.password-toggle')!;

        expect(password.type).toBe('password');
        toggle.click();
        fixture.detectChanges();
        expect(password.type).toBe('text');
        expect(toggle.getAttribute('aria-label')).toBe('Hide password');
        toggle.click();
        fixture.detectChanges();
        expect(password.type).toBe('password');
    });


    it.each(['/?source=login', '/owner-portal/unknown', '/employee-portal/schedule/extra'])(
        'uses the verified dashboard when the return URL cannot be used (%s)',
        async (returnUrl) => {
            route.snapshot.data = { portalType: 'STAFF' };
            mockAuthService.login.mockResolvedValue({ uid: '123' });
            mockAuthorizationService.loadCurrentUser.mockResolvedValue({ firebaseUid: '123', role: Role.EMPLOYEE });
            vi.spyOn(route.snapshot.queryParamMap, 'get').mockReturnValue(returnUrl);
            const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

            await component.login();

            expect(navigate).toHaveBeenCalledExactlyOnceWith('/employee-portal');
        },
    );

});
