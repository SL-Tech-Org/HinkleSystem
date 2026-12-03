import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { AuthService } from '../lib/auth/auth';

vi.mock('firebase/auth', () => ({
    getAuth: () => ({}),
    onAuthStateChanged: () => () => undefined,
    browserSessionPersistence: {},
    browserLocalPersistence: {},
    setPersistence: async () => undefined,
    signInWithEmailAndPassword: async (_auth: unknown, email: string) => ({
        user: { uid: 'signed-in-user', email }
    })
}));

it('returns the identity supplied by Firebase after signing in', async () => {
    const email = 'customer@example.invalid';
    const user = await TestBed.inject(AuthService).login(email, 'test-password');
    expect(user.uid).toBe('signed-in-user');
    expect(user.email).toBe(email);
});
