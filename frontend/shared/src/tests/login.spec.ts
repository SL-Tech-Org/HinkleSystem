import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FirebaseError } from 'firebase/app';

import { Login } from '../lib/auth/login/login';
import { AuthService } from '../lib/auth/auth';

describe('Login', () => {
    let component: Login;
    let fixture: ComponentFixture<Login>;
    let router: Router;

    const mockAuthService = {
        login: vi.fn()
    };

    beforeEach(async () => {
        vi.clearAllMocks();

        await TestBed.configureTestingModule({
            imports: [Login],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: mockAuthService
                }
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(Login);
        component = fixture.componentInstance;
        router = TestBed.inject(Router);

        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });

    it('should toggle password visibility', () => {
        component.togglePasswordVisibility();

        expect(component.showPassword).toBe(true);

        component.togglePasswordVisibility();

        expect(component.showPassword).toBe(false);
    });

    it('should redirect to home after successful login', async () => {
        // Arrange
        component.email = 'customer@example.com';
        component.password = 'password123';

        mockAuthService.login.mockResolvedValue({ uid: '123' });

        const navigate = vi.spyOn(router, 'navigate')
            .mockResolvedValue(true);

        // Act
        await component.login();

        // Assert
        expect(navigate).toHaveBeenCalledWith(['/']);
    });

    it('should display an error for invalid credentials', async () => {
        // Arrange
        mockAuthService.login.mockRejectedValue(
            new FirebaseError('auth/invalid-credential', '')
        );

        // Act
        await component.login();

        // Assert
        expect(component.errorMessage()).toBe(
            'Invalid email or password. Please try again.'
        );
    });

    it('should stop loading after a failed login', async () => {
        // Arrange
        mockAuthService.login.mockRejectedValue(
            new FirebaseError('auth/invalid-credential', '')
        );

        // Act
        await component.login();

        // Assert
        expect(component.isLoading()).toBe(false);
    });
});