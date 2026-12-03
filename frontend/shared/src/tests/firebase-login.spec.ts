import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { AuthService, FIREBASE_PASSWORD_SIGN_IN } from '../lib/auth/auth';
import { auth } from '../lib/config/firebase.config';

it('returns the identity supplied by Firebase after signing in', async () => {
    const email = 'customer@example.invalid';
    const signIn = vi.fn().mockResolvedValue({ user: { uid: 'signed-in-user', email } });
    TestBed.configureTestingModule({ providers: [{ provide: FIREBASE_PASSWORD_SIGN_IN, useValue: signIn }] });
    const user = await TestBed.inject(AuthService).login(email, 'test-password');
    expect(signIn).toHaveBeenCalledWith(auth, email, 'test-password');
    expect(user.uid).toBe('signed-in-user');
    expect(user.email).toBe(email);
});
