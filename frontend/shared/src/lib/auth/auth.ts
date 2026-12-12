import { inject, Injectable, InjectionToken, signal } from '@angular/core';
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence,
    onAuthStateChanged,
    User
} from 'firebase/auth';

import { auth } from '../config/firebase.config';

export const FIREBASE_PASSWORD_SIGN_IN = new InjectionToken<typeof signInWithEmailAndPassword>(
    'Firebase password sign-in', { providedIn: 'root', factory: () => signInWithEmailAndPassword }
);

export const FIREBASE_CREATE_USER = new InjectionToken<typeof createUserWithEmailAndPassword>(
    'Firebase user registration', { providedIn: 'root', factory: () => createUserWithEmailAndPassword }
);

@Injectable({
    providedIn: 'root'
})
export class AuthService {
    private readonly signIn = inject(FIREBASE_PASSWORD_SIGN_IN);
    private readonly createUser = inject(FIREBASE_CREATE_USER);

    private readonly currentUser = signal<User | null>(null);

    readonly user = this.currentUser.asReadonly();

    private readonly authInitialized = signal(false);

    readonly isAuthReady = this.authInitialized.asReadonly();

    constructor() {
        onAuthStateChanged(auth, (user) => {
            this.currentUser.set(user);
            this.authInitialized.set(true);
        });
    }

    async login(
        email: string,
        password: string,
        rememberMe: boolean = false
    ) {
        console.time('Session persistence');

        try {
            await setPersistence(
                auth,
                rememberMe
                    ? browserLocalPersistence
                    : browserSessionPersistence
            );
        } finally {
            console.timeEnd('Session persistence');
        }

        console.time('Firebase authentication');

        try {
            const credential = await this.signIn(
                auth,
                email,
                password
            );

            return credential.user;
        } finally {
            console.timeEnd('Firebase authentication');
        }
    }

    async logout(): Promise<void> {
        await signOut(auth);
    }

    getCurrentUser() {
        return auth.currentUser;
    }

    async getToken() {
        return auth.currentUser?.getIdToken() ?? null;
    }
    async waitForAuth(): Promise<void> {
        await auth.authStateReady();
    }
    async createUserWithEmailAndPassword(email: string, password: string) {
        const credential = await this.createUser(auth, email, password);
        return credential.user;
    }
}
