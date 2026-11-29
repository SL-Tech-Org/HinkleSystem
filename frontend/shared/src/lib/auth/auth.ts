import { Injectable } from '@angular/core';
import {
    signInWithEmailAndPassword,
    signOut,
    User
} from 'firebase/auth';

import { auth } from '../config/firebase.config';

@Injectable({
    providedIn: 'root',
})
export class AuthService {

    async login(email: string, password: string): Promise<User> {
        const credentials = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        return credentials.user;
    }

    async logout(): Promise<void> {
        await signOut(auth);
    }

    getCurrentUser(): User | null {
        return auth.currentUser;
    }

    async getToken(): Promise<string | null> {
        const user = auth.currentUser;

        return user ? await user.getIdToken() : null;
    }
}