import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService, AuthorizationService, PublicNavbar } from 'shared';

describe('PublicNavbar', () => {
    let component: PublicNavbar;
    let fixture: ComponentFixture<PublicNavbar>;

    const mockAuthService = {
        user: signal<{ email: string } | null>(null),
        isAuthReady: signal(true),
        logout: vi.fn()
    };
    const mockAuthorizationService = { clear: vi.fn() };

    beforeEach(async () => {
        vi.clearAllMocks();

        mockAuthService.user.set(null);
        mockAuthService.logout.mockResolvedValue(undefined);

        await TestBed.configureTestingModule({
            imports: [PublicNavbar],
            providers: [
                provideRouter([]),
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

        fixture = TestBed.createComponent(PublicNavbar);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should show sign in when logged out', () => {
        expect(
            fixture.nativeElement.querySelector('.login-button')
        ).not.toBeNull();
    });

    it('should show account icon when logged in', () => {
        mockAuthService.user.set({
            email: 'customer@example.com'
        });

        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelector('.avatar')?.textContent.trim()
        ).toBe('C');

        expect(
            fixture.nativeElement.querySelector('.login-button')
        ).toBeNull();
    });

    it('should toggle the account menu', () => {
        component.toggleAccount();
        expect(component.accountOpen()).toBe(true);

        component.toggleAccount();
        expect(component.accountOpen()).toBe(false);
    });

    it('should log out the user', async () => {
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        component.toggleAccount();
        component.toggleMenu();

        await component.logout();

        expect(mockAuthService.logout).toHaveBeenCalled();
        expect(mockAuthorizationService.clear).toHaveBeenCalled();
        expect(component.accountOpen()).toBe(false);
        expect(component.menuOpen()).toBe(false);
        expect(navigate).toHaveBeenCalledWith(['/']);
    });
});
