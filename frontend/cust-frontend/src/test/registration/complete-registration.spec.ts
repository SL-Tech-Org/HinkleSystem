import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgForm } from '@angular/forms';
import { Router, provideRouter } from '@angular/router';
import { describe, it, expect, vi } from 'vitest';
import { AuthService } from 'shared';
import { CompleteRegistration } from '../../app/pages/registration/complete-registration';

describe('CompleteRegistration', () => {
    it('uses the existing verified Firebase user and completes the missing profile', async () => {
        const user = {
            uid: 'existing-uid',
            emailVerified: true,
            reload: vi.fn().mockResolvedValue(undefined),
            getIdToken: vi.fn().mockResolvedValue('fresh-token')
        };
        const auth = {
            waitForAuth: vi.fn().mockResolvedValue(undefined),
            getCurrentUser: vi.fn().mockReturnValue(user)
        };
        TestBed.configureTestingModule({
            imports: [CompleteRegistration],
            providers: [
                provideRouter([]),
                provideHttpClient(),
                provideHttpClientTesting(),
                {provide: AuthService, useValue: auth}
            ]
        });
        const fixture = TestBed.createComponent(CompleteRegistration);
        const router = TestBed.inject(Router);
        const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
        fixture.detectChanges();
        await vi.waitFor(() => expect(fixture.componentInstance.ready()).toBe(true));

        fixture.componentInstance.firstName = 'Ada';
        fixture.componentInstance.lastName = 'Lovelace';
        fixture.componentInstance.phoneNumber = '5145550101';
        const pending = fixture.componentInstance.complete({invalid: false} as NgForm);
        const http = TestBed.inject(HttpTestingController);
        let requests: ReturnType<typeof http.match> = [];
        await vi.waitFor(() => {
            requests = http.match('/api/customers/register');
            expect(requests).toHaveLength(1);
        });
        const request = requests[0];
        expect(request.request.body).toEqual({
            firstName: 'Ada', lastName: 'Lovelace', phoneNumber: '5145550101'
        });
        expect(request.request.headers.get('Authorization')).toBe('Bearer fresh-token');
        request.flush({});
        await pending;
        expect(user.getIdToken).toHaveBeenCalledTimes(2);
        expect(navigate).toHaveBeenCalledWith(['/']);
        http.verify();
    });
});
