import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AuthService } from 'shared';

import { Navbar } from '../app/components/navbar/navbar';

describe('Navbar', () => {
    let component: Navbar;
    let fixture: ComponentFixture<Navbar>;

    const mockAuthService = {
        user: signal<{ email: string } | null>(null),
        isAuthReady: signal(true),
        logout: vi.fn()
    };

    beforeEach(async () => {
        vi.clearAllMocks();

        mockAuthService.user.set(null);
        mockAuthService.logout.mockResolvedValue(undefined);

        await TestBed.configureTestingModule({
            imports: [Navbar],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: mockAuthService
                }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(Navbar);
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
            fixture.nativeElement.querySelector('.account-icon')
        ).not.toBeNull();

        expect(
            fixture.nativeElement.querySelector('.login-button')
        ).toBeNull();
    });

    it('should toggle the account menu', () => {
        component.toggleMenu();
        expect(component.isMenuOpen).toBe(true);

        component.toggleMenu();
        expect(component.isMenuOpen).toBe(false);
    });

    it('should log out the user', async () => {
        component.isMenuOpen = true;

        await component.logout();

        expect(mockAuthService.logout).toHaveBeenCalled();
        expect(component.isMenuOpen).toBe(false);
    });
});