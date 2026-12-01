import { TestBed } from '@angular/core/testing';
import { AuthService } from '../lib/auth/auth';
import { auth } from '../lib/config/firebase.config';
import {
    describe,
    beforeEach,
    afterEach,
    it,
    expect,
    vi
} from 'vitest';
import {
    browserLocalPersistence,
    browserSessionPersistence
} from 'firebase/auth';

describe('AuthService', () => {
    let service: AuthService;

    beforeEach(async () => {
        await auth.authStateReady();

        TestBed.configureTestingModule({});
        service = TestBed.inject(AuthService);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('should return the current user', () => {
        expect(service.getCurrentUser()).toBe(auth.currentUser);
    });

    it('should log out the user', async () => {
        const signOutSpy = vi.spyOn(auth, 'signOut')
            .mockResolvedValue(undefined);

        await service.logout();

        expect(signOutSpy).toHaveBeenCalledOnce();
    });

    it('should propagate logout errors', async () => {
        vi.spyOn(auth, 'signOut')
            .mockRejectedValue(new Error('Logout failed'));

        await expect(service.logout())
            .rejects.toThrow('Logout failed');
    });

    it('should wait for authentication to initialize', async () => {
        const authReadySpy = vi.spyOn(auth, 'authStateReady')
            .mockResolvedValue(undefined);

        await service.waitForAuth();

        expect(authReadySpy).toHaveBeenCalledOnce();
    });

    it('should select local persistence when remember me is enabled', async () => {
        const persistenceSpy = vi.spyOn(auth, 'setPersistence')
            .mockRejectedValue(new Error('Persistence failed'));

        await expect(
            service.login('customer@example.com', 'password123', true)
        ).rejects.toThrow('Persistence failed');

        expect(persistenceSpy).toHaveBeenCalledWith(
            browserLocalPersistence
        );
    });

    it('should select session persistence when remember me is disabled', async () => {
        const persistenceSpy = vi.spyOn(auth, 'setPersistence')
            .mockRejectedValue(new Error('Persistence failed'));

        await expect(
            service.login('customer@example.com', 'password123', false)
        ).rejects.toThrow('Persistence failed');

        expect(persistenceSpy).toHaveBeenCalledWith(
            browserSessionPersistence
        );
    });

    it('should return null when no user is authenticated', async () => {
        expect(auth.currentUser).toBeNull();

        const token = await service.getToken();

        expect(token).toBeNull();
    });

    it('should use session persistence by default', async () => {
        const persistenceSpy = vi.spyOn(auth, 'setPersistence')
            .mockRejectedValue(new Error('Persistence failed'));

        await expect(
            service.login('customer@example.com', 'password123')
        ).rejects.toThrow('Persistence failed');

        expect(persistenceSpy).toHaveBeenCalledWith(
            browserSessionPersistence
        );
    });
});