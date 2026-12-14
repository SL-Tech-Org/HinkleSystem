import { TestBed } from '@angular/core/testing';
import { AuthService, FIREBASE_CREATE_USER, FIREBASE_PASSWORD_SIGN_IN } from '../../lib/auth/auth';
import { auth } from '../../lib/config/firebase.config';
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
    let signIn: ReturnType<typeof vi.fn>;
    let createUser: ReturnType<typeof vi.fn>;

    beforeEach(async () => {
        await auth.authStateReady();

        signIn = vi.fn();
        createUser = vi.fn();
        TestBed.configureTestingModule({
            providers: [
                { provide: FIREBASE_PASSWORD_SIGN_IN, useValue: signIn },
                { provide: FIREBASE_CREATE_USER, useValue: createUser },
            ]
        });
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

    it('returns the identity supplied by Firebase after signing in', async () => {
        const email = 'customer@example.invalid';
        signIn.mockResolvedValue({ user: { uid: 'signed-in-user', email } });
        vi.spyOn(auth, 'setPersistence').mockResolvedValue(undefined);

        const user = await service.login(email, 'test-password');

        expect(signIn).toHaveBeenCalledWith(auth, email, 'test-password');
        expect(user.uid).toBe('signed-in-user');
        expect(user.email).toBe(email);
    });

    it('returns the signed-in user’s ID token', async () => {
        const getIdToken = vi.fn().mockResolvedValue('test-id-token');
        const user = { uid: 'signed-in-user', getIdToken };
        const descriptor = Object.getOwnPropertyDescriptor(auth, 'currentUser')!;
        try {
            Object.defineProperty(auth, 'currentUser', { value: user, configurable: true });
            await expect(service.getToken()).resolves.toBe('test-id-token');
            expect(getIdToken).toHaveBeenCalledOnce();
        } finally {
            Object.defineProperty(auth, 'currentUser', descriptor);
        }
    });


    it('returns the user created by Firebase registration', async () => {
        const registeredUser = { uid: 'registered-user' };
        createUser.mockResolvedValueOnce({ user: registeredUser });

        await expect(service.createUserWithEmailAndPassword('customer@example.invalid', 'test-password'))
            .resolves.toBe(registeredUser);
        expect(createUser).toHaveBeenCalledWith(
            auth, 'customer@example.invalid', 'test-password',
        );
    });


    it('initializes with the default Firebase adapters when no overrides are provided', () => {
        TestBed.resetTestingModule();
        const defaultService = TestBed.inject(AuthService);

        expect(defaultService.getCurrentUser()).toBe(auth.currentUser);
    });

});
