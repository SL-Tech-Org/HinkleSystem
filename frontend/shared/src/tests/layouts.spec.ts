import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../lib/auth/auth';
import { AuthorizationService } from '../lib/auth/authorization.service';
import { Role } from '../lib/auth/role';
import { AccessDenied } from '../lib/auth/access-denied/access-denied';
import { PublicNavbar } from '../lib/layout/public-navbar/public-navbar';
import { PublicFooter } from '../lib/layout/public-footer/public-footer';
import { PortalLayout } from '../lib/layout/portal-layout/portal-layout';

describe('public and portal layouts', () => {
    const account = signal<{email: string} | null>(null);
    const role = signal<{role: Role} | null>(null);
    const auth = { user: account, isAuthReady: signal(true), logout: vi.fn() };
    const authorization = { user: role, loadCurrentUser: vi.fn(), clear: vi.fn() };

    beforeEach(() => {
        vi.resetAllMocks();
        account.set(null);
        role.set(null);
        TestBed.configureTestingModule({ providers: [
            provideRouter(['', 'register', 'contact', 'customer-portal'].map(path => ({ path, component: AccessDenied }))),
            { provide: AuthService, useValue: auth },
            { provide: AuthorizationService, useValue: authorization }
        ] });
    });

    it.each([false, true])('renders public navigation and contact links for staff=%s', staff => {
        if (staff) TestBed.inject(ActivatedRoute).snapshot.data = {publicHomeUrl: 'https://customer.example'};
        const nav = TestBed.createComponent(PublicNavbar);
        const footer = TestBed.createComponent(PublicFooter);
        nav.detectChanges();
        footer.detectChanges();
        expect(footer.nativeElement.querySelector('nav a').getAttribute('href')).toBe(staff ? 'https://customer.example' : '/');
        expect(Boolean(footer.nativeElement.querySelector('.footer-contact a'))).toBe(!staff);
        expect(Boolean(nav.nativeElement.querySelector('a.register-button'))).toBe(!staff);
        expect(nav.nativeElement.querySelector('.navigation .unavailable')).toBeNull();
        expect(footer.nativeElement.querySelector('nav span')).toBeNull();
        expect(Boolean(nav.nativeElement.querySelector('.register-button'))).toBe(!staff);
        expect(Boolean(footer.nativeElement.querySelector('.footer-contact'))).toBe(!staff);
        nav.componentInstance.toggleMenu();
        nav.detectChanges();
        expect(nav.nativeElement.textContent).toContain('Home');
        const languageButtons = nav.nativeElement.querySelectorAll('.language-selector button');
        expect(Array.from(languageButtons, (button: unknown) => (button as HTMLButtonElement).textContent?.trim())).toEqual(['EN', 'FR']);
        expect(Array.from(languageButtons, (button: unknown) => (button as HTMLButtonElement).disabled)).toEqual([true, true]);
        if (staff) {
            nav.componentInstance.closeMenu();
        } else {
            vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
            nav.nativeElement.querySelector('.navigation a').click();
        }
        expect(nav.componentInstance.menuOpen()).toBe(false);
    });

    it('hides unavailable public navigation and registration until routes exist', () => {
        const router = TestBed.inject(Router);
        router.resetConfig(router.config.filter(route => route.path === ''));
        const nav = TestBed.createComponent(PublicNavbar);
        const footer = TestBed.createComponent(PublicFooter);
        nav.detectChanges();
        footer.detectChanges();

        const labels = (element: HTMLElement, selector: string) =>
            Array.from(element.querySelectorAll(selector), item => item.textContent?.trim());
        expect(labels(nav.nativeElement, '.navigation a, .navigation span')).toEqual(['Home']);
        expect(labels(footer.nativeElement, 'nav a, nav span')).toEqual(['Home']);
        expect(nav.nativeElement.querySelector('.register-button')).toBeNull();
        expect(nav.nativeElement.querySelector('.login-button')).not.toBeNull();
        expect(footer.nativeElement.querySelector('.footer-contact')).toBeNull();
        expect(footer.nativeElement.querySelector('.legal-links')).toBeNull();
    });

    it('resolves the account destination and handles logout retries', async () => {
        const fixture = TestBed.createComponent(PublicNavbar);
        const nav = fixture.componentInstance;
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        account.set({email: 'customer@example.invalid'});
        fixture.detectChanges();
        fixture.nativeElement.querySelector('.account-button').click();
        fixture.detectChanges();
        expect(fixture.nativeElement.textContent).toContain('Open my portal');
        auth.logout.mockRejectedValueOnce(new Error('offline'));
        fixture.nativeElement.querySelector('.logout-button').click();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Unable to sign out');
        for (const [user, destination] of [[null, '/login'], [{role:Role.CUSTOMER}, '/customer-portal']] as const) {
            authorization.loadCurrentUser.mockResolvedValueOnce(user);
            if (!nav.accountOpen()) {
                fixture.nativeElement.querySelector('.account-button').click();
                fixture.detectChanges();
            }
            fixture.nativeElement.querySelector('.portal-button').click();
            await fixture.whenStable();
            fixture.detectChanges();
            expect(navigate).toHaveBeenLastCalledWith([destination]);
        }
        authorization.loadCurrentUser.mockRejectedValueOnce(new Error('denied'));
        await nav.openAccount();
        expect(navigate).toHaveBeenLastCalledWith(['/access-denied']);
        await nav.logout();
        expect(authorization.clear).toHaveBeenCalledOnce();
        expect(navigate).toHaveBeenLastCalledWith(['/']);
    });

    it('renders role-specific navigation and handles sign-out', async () => {
        const fixture = TestBed.createComponent(PortalLayout);
        const portal = fixture.componentInstance;
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        fixture.detectChanges();
        expect(portal.portalTitle()).toBe('');
        expect(portal.navigationItems()).toEqual([]);
        for (const [value, title, path] of [
            [Role.CUSTOMER, 'CUSTOMER PORTAL', '/customer-portal/booking'],
            [Role.EMPLOYEE, 'EMPLOYEE PORTAL', '/employee-portal/schedule'],
            [Role.OWNER, 'OWNER PORTAL', '/owner-portal/reports']
        ] as const) {
            role.set({role:value});
            fixture.detectChanges();
            expect(fixture.nativeElement.textContent).toContain(title);
            expect(portal.navigationItems().some(item => item.path === path)).toBe(true);
        }
        const languageButtons = fixture.nativeElement.querySelectorAll('.language-selector button');
        expect(Array.from(languageButtons, (button: unknown) => (button as HTMLButtonElement).disabled)).toEqual([true, true]);
        portal.toggleMenu();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.sidebar.open')).toBeTruthy();
        vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
        fixture.nativeElement.querySelector('.sidebar nav a').click();
        expect(portal.menuOpen()).toBe(false);
        auth.logout.mockRejectedValueOnce(new Error('offline'));
        await portal.logout();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Unable to sign out');
        await portal.logout();
        expect(portal.menuOpen()).toBe(false);
        expect(navigate).toHaveBeenCalledWith(['/']);
    });

    it('provides a way home from access denied', () => {
        const fixture = TestBed.createComponent(AccessDenied);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/');
    });
});
