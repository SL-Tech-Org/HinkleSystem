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
    const account = signal<{ email: string | null } | null>(null);
    const role = signal<{ role: Role } | null>(null);
    const auth = { user: account, isAuthReady: signal(true), logout: vi.fn() };
    const authorization = { user: role, loadCurrentUser: vi.fn(), clear: vi.fn() };

    beforeEach(() => {
        localStorage.setItem('hinkle.language', 'en');
        vi.resetAllMocks();
        account.set(null);
        auth.isAuthReady.set(true);
        role.set(null);
        TestBed.configureTestingModule({
            providers: [
                provideRouter(
                    ['', 'register', 'contact', 'customer-portal'].map((path) => ({
                        path,
                        component: AccessDenied
                    }))
                ),
                { provide: AuthService, useValue: auth },
                { provide: AuthorizationService, useValue: authorization }
            ]
        });
    });

    it.each([false, true])('renders public navigation and contact links for staff=%s', (staff) => {
        if (staff)
            TestBed.inject(ActivatedRoute).snapshot.data = {
                publicHomeUrl: 'https://customer.example'
            };
        const nav = TestBed.createComponent(PublicNavbar);
        const footer = TestBed.createComponent(PublicFooter);
        nav.detectChanges();
        footer.detectChanges();
        expect(footer.nativeElement.querySelector('nav a').getAttribute('href')).toBe(
            staff ? 'https://customer.example' : '/'
        );
        expect(Boolean(footer.nativeElement.querySelector('.footer-contact a'))).toBe(!staff);
        expect(Boolean(nav.nativeElement.querySelector('a.register-button'))).toBe(!staff);
        expect(nav.nativeElement.querySelector('.navigation .unavailable')).toBeNull();
        expect(footer.nativeElement.querySelector('nav span')).toBeNull();
        expect(Boolean(nav.nativeElement.querySelector('.register-button'))).toBe(!staff);
        expect(Boolean(footer.nativeElement.querySelector('.footer-contact'))).toBe(!staff);
        nav.componentInstance.toggleMenu();
        nav.detectChanges();
        const homeLink = Array.from(
            (nav.nativeElement as HTMLElement).querySelectorAll('.navigation a')
        ).find(link => link.textContent?.trim() === 'Home');

        expect(Boolean(homeLink)).toBe(!staff);
        expect(nav.nativeElement.querySelector('.language-selector')).not.toBeNull();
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
        router.resetConfig(router.config.filter((route) => route.path === ''));
        const nav = TestBed.createComponent(PublicNavbar);
        const footer = TestBed.createComponent(PublicFooter);
        nav.detectChanges();
        footer.detectChanges();

        const labels = (element: HTMLElement, selector: string) =>
            Array.from(element.querySelectorAll(selector), (item) => item.textContent?.trim());
        expect(labels(nav.nativeElement, '.navigation a, .navigation span')).toEqual(['Home']);
        expect(labels(footer.nativeElement, 'nav a, nav span')).toEqual(['Home']);
        expect(nav.nativeElement.querySelector('.register-button')).toBeNull();
        expect(nav.nativeElement.querySelector('.login-button')).not.toBeNull();
        expect(footer.nativeElement.querySelector('.footer-contact')).toBeNull();
        expect(footer.nativeElement.querySelector('.legal-links')).toBeNull();
    });

    it('shows only sign out in the public account menu and handles logout retries', async () => {
        const fixture = TestBed.createComponent(PublicNavbar);
        const nav = fixture.componentInstance;
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        account.set({ email: 'customer@example.invalid' });
        fixture.detectChanges();
        fixture.nativeElement.querySelector('.account-button').click();
        fixture.detectChanges();
        const buttons = Array.from(
            (fixture.nativeElement as HTMLElement).querySelectorAll('.account-dropdown button'),
            (button) => button.textContent?.trim()
        );
        expect(buttons).toEqual(['Sign out']);
        expect(fixture.nativeElement.querySelector('.portal-button')).toBeNull();
        auth.logout.mockRejectedValueOnce(new Error('offline'));
        fixture.nativeElement.querySelector('.logout-button').click();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
            'Unable to sign out'
        );
        fixture.nativeElement.querySelector('.language-selector[lang=fr]').click();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.logout-button').textContent.trim()).toBe('Se déconnecter');
        expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('Impossible de vous déconnecter');
        expect(nav.accountOpen()).toBe(true);
        await nav.logout();
        expect(authorization.clear).toHaveBeenCalledOnce();
        expect(nav.accountOpen()).toBe(false);
        expect(navigate).toHaveBeenLastCalledWith(['/']);
    });

    it('shows My vehicles only for a verified customer when the route exists', () => {
        const router = TestBed.inject(Router);
        router.resetConfig([...router.config.filter(route => route.path !== 'customer-portal'), {
            path: 'customer-portal', children: [{ path: 'vehicles', component: AccessDenied }]
        }]);
        account.set({ email: 'customer@example.invalid' });
        role.set({ role: Role.CUSTOMER });
        const fixture = TestBed.createComponent(PublicNavbar);
        fixture.detectChanges();
        fixture.componentInstance.toggleAccount();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.account-link')?.getAttribute('href'))
            .toBe('/customer-portal/vehicles');
        role.set({ role: Role.OWNER });
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.account-link')).toBeNull();
        role.set({ role: Role.EMPLOYEE });
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.account-link')).toBeNull();
    });

    it('shows My appointments directly in the navbar and footer only for a verified customer', () => {
        const router = TestBed.inject(Router);
        router.resetConfig([
            ...router.config.filter(route => route.path !== 'customer-portal'),
            {
                path: 'customer-portal',
                children: [
                    { path: 'vehicles', component: AccessDenied },
                    { path: 'appointments', component: AccessDenied },
                ],
            },
        ]);
        account.set({ email: 'customer@example.invalid' });
        role.set({ role: Role.CUSTOMER });

        const navbar = TestBed.createComponent(PublicNavbar);
        const footer = TestBed.createComponent(PublicFooter);
        navbar.detectChanges();
        footer.detectChanges();

        expect(navbar.nativeElement.querySelector('.navigation a[href="/customer-portal/appointments"]')?.textContent)
            .toContain('My appointments');
        expect(footer.nativeElement.querySelector('.footer-navigation a[href="/customer-portal/appointments"]')?.textContent)
            .toContain('My appointments');

        navbar.componentInstance.toggleAccount();
        navbar.detectChanges();
        expect(navbar.nativeElement.querySelectorAll('.account-dropdown .account-link'))
            .toHaveLength(1);
        expect(navbar.nativeElement.querySelector('.account-dropdown .account-link')?.getAttribute('href'))
            .toBe('/customer-portal/vehicles');

        role.set({ role: Role.EMPLOYEE });
        navbar.detectChanges();
        footer.detectChanges();
        expect(navbar.nativeElement.querySelector('.navigation a[href="/customer-portal/appointments"]')).toBeNull();
        expect(footer.nativeElement.querySelector('.footer-navigation a[href="/customer-portal/appointments"]')).toBeNull();
    });

    it('renders role-specific navigation and handles sign-out', async () => {
        const fixture = TestBed.createComponent(PortalLayout);
        const portal = fixture.componentInstance;
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        fixture.detectChanges();
        expect(portal.navigationItems()).toEqual([]);
        role.set({ role: Role.CUSTOMER });
        fixture.detectChanges();
        expect(portal.navigationItems()).toEqual([]);
        for (const [value, path] of [
            [Role.EMPLOYEE, '/employee-portal'],
            [Role.OWNER, '/owner-portal']
        ] as const) {
            role.set({ role: value });
            fixture.detectChanges();
<<<<<<< HEAD
            expect(portal.navigationItems()).toEqual(
                value === Role.OWNER
                    ? [
                          { label: 'Dashboard', path },
                          { label: 'Services', path: '/owner-portal/services' },
                          { label: 'Employees', path: '/owner-portal/employees' },
                      ]
                    : [{ label: 'Dashboard', path }]
            );
=======
            expect(portal.navigationItems()).toEqual([
                { label: 'Dashboard', path },
                { label: 'Work Schedule', path: `${path}/schedule` },
                ...(value === Role.OWNER
                    ? [{ label: 'Services', path: '/owner-portal/services' }]
                    : [])
            ]);
>>>>>>> 2be0fe7ba5f3deba74aca47d964ac16dd56199b5
            expect(fixture.nativeElement.querySelector('.portal-title')).toBeNull();
            expect(fixture.nativeElement.querySelector('.brand').getAttribute('href')).toBe(path);
            const links = Array.from(
                (fixture.nativeElement as HTMLElement).querySelectorAll('.sidebar nav a'),
                (link) => link.textContent?.trim()
            );
<<<<<<< HEAD
            expect(links).toEqual(value === Role.OWNER ? ['Dashboard', 'Services','Employees'] : ['Dashboard']);
=======
            expect(links).toEqual(value === Role.OWNER
                ? ['Dashboard', 'Work Schedule', 'Services']
                : ['Dashboard', 'Work Schedule']);
>>>>>>> 2be0fe7ba5f3deba74aca47d964ac16dd56199b5
        }
        fixture.nativeElement.querySelector('.language-selector[lang=fr]').click();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.sidebar nav a').textContent.trim()).toBe('Tableau de bord');
        expect(fixture.nativeElement.querySelector('.sign-out').textContent.trim()).toBe('Se déconnecter');
        fixture.nativeElement.querySelector('.language-selector[lang=en]').click();
        fixture.detectChanges();
        portal.toggleMenu();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.sidebar.open')).toBeTruthy();
        vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
        fixture.nativeElement.querySelector('.sidebar nav a').click();
        expect(portal.menuOpen()).toBe(false);
        auth.logout.mockRejectedValueOnce(new Error('offline'));
        await portal.logout();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
            'Unable to sign out'
        );
        await portal.logout();
        expect(portal.menuOpen()).toBe(false);
        expect(navigate).toHaveBeenCalledWith(['/']);
    });

    it('provides a way home from access denied', () => {
        const fixture = TestBed.createComponent(AccessDenied);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/');
    });

    it.each(['', null])('verifies a restored account with email %j before showing the vehicle link', async (email) => {
        const router = TestBed.inject(Router);
        router.resetConfig([{ path: 'customer-portal', children: [{ path: 'vehicles', component: AccessDenied }] }]);
        vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
        account.set({ email });
        authorization.loadCurrentUser.mockRejectedValueOnce(new Error('offline'));
        const fixture = TestBed.createComponent(PublicNavbar);
        const host = fixture.nativeElement as HTMLElement;
        fixture.detectChanges();

        host.querySelector<HTMLButtonElement>('.menu-toggle')!.click();
        host.querySelector<HTMLButtonElement>('.account-button')!.click();
        await fixture.whenStable();
        fixture.detectChanges();
        expect(host.querySelector('.avatar')?.textContent?.trim()).toBe('U');
        expect(authorization.loadCurrentUser).toHaveBeenCalledOnce();
        expect(host.querySelector('.account-link')).toBeNull();

        role.set({ role: Role.CUSTOMER });
        fixture.detectChanges();
        host.querySelector<HTMLAnchorElement>('.account-link')!.click();
        fixture.detectChanges();
        expect(host.querySelector('.account-dropdown')).toBeNull();
        expect(host.querySelector('.navigation.open')).not.toBeNull();
    });

    it('sends staff to sign-in when signing out through portal navigation', async () => {
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
        const fixture = TestBed.createComponent(PortalLayout);
        const host = fixture.nativeElement as HTMLElement;
        fixture.detectChanges();
        host.querySelector<HTMLButtonElement>('.menu-toggle')!.click();
        fixture.detectChanges();
        expect(host.querySelector('.sidebar.open')).not.toBeNull();
        host.querySelector<HTMLButtonElement>('.sign-out')!.click();
        await fixture.whenStable();
        fixture.detectChanges();

        expect(auth.logout).toHaveBeenCalledOnce();
        expect(navigate).toHaveBeenCalled();
        expect(host.querySelector('.sidebar.open')).toBeNull();
    });

    it('returns to sign-in after signing out from the staff public layout', async () => {
        TestBed.inject(ActivatedRoute).snapshot.data = { publicHomeUrl: 'https://customer.example' };
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        account.set({ email: 'employee@example.invalid' });
        const fixture = TestBed.createComponent(PublicNavbar);
        fixture.detectChanges();
        await fixture.componentInstance.logout();

        expect(navigate).toHaveBeenCalledWith(['/login']);
    });


    it('waits for authentication before showing account actions', () => {
        auth.isAuthReady.set(false);
        const fixture = TestBed.createComponent(PublicNavbar);
        fixture.detectChanges();
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.login-button, .account-button')).toBeNull();

        auth.isAuthReady.set(true);
        fixture.detectChanges();
        expect(host.querySelector('.login-button')).not.toBeNull();
    });

});
