import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgForm } from '@angular/forms';
import { Router, provideRouter } from '@angular/router';
import { describe, it, expect, vi } from 'vitest';
import { AuthService } from 'shared';
import { CompleteRegistration } from '../../app/pages/registration/complete-registration';

describe('CompleteRegistration', () => {
    function setup(user: any) {
        const auth = {
            waitForAuth: vi.fn().mockResolvedValue(undefined),
            getCurrentUser: vi.fn().mockReturnValue(user)
        };
        TestBed.configureTestingModule({
            imports: [CompleteRegistration],
            providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
                {provide: AuthService, useValue: auth}]
        });
        const fixture = TestBed.createComponent(CompleteRegistration);
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
        const http = TestBed.inject(HttpTestingController);
        fixture.detectChanges();
        return {fixture, component: fixture.componentInstance, navigate, http, auth};
    }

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

    it('redirects a signed-out visitor to login', async () => {
        const {navigate, http} = setup(null);
        await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/login']));
        http.expectNone('/api/customers/register');
        http.verify();
    });

    it('redirects an unverified account to verification', async () => {
        const user = {emailVerified: false, reload: vi.fn().mockResolvedValue(undefined)};
        const {navigate, http} = setup(user);
        await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith(['/verify-email']));
        http.expectNone('/api/customers/register');
        http.verify();
    });

    it('stops registration after an invalid form', async () => {
        const user = {emailVerified: true, reload: vi.fn().mockResolvedValue(undefined)};
        const {component, http} = setup(user);
        await vi.waitFor(() => expect(component.ready()).toBe(true));
        await component.complete({invalid: true} as NgForm);
        http.expectNone('/api/customers/register');
        http.verify();
    });

    it.each(['first', 'last'])('checks the trimmed length of the %s name in the form', async field => {
        const user = {emailVerified: true, reload: vi.fn().mockResolvedValue(undefined)};
        const {fixture, component, http} = setup(user);
        await vi.waitFor(() => expect(component.ready()).toBe(true));
        fixture.detectChanges();
        await fixture.whenStable();
        const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
        const button = form.querySelector('button')!;
        function fill(id: string, value: string): void {
            const input = form.querySelector<HTMLInputElement>('#finish-' + id)!;
            input.value = value;
            input.dispatchEvent(new Event('input'));
            fixture.detectChanges();
        }

        fill('first-name', 'Ada');
        fill('last-name', 'Lovelace');
        fill('phone', '5145550101');

        for (const invalid of ['   ', '  Al  ', 'abcdefghijklmnop']) {
            fill(field + '-name', invalid);
            expect(button.disabled).toBe(true);
            expect(form.querySelector('[role="alert"]')?.textContent)
                .toBe(component.text().completeRegistrationNameLength);
        }
        for (const valid of ['  Ada  ', '  abcdefghijklmno  ', 'Van der Berg']) {
            fill(field + '-name', valid);
            expect(button.disabled).toBe(false);
        }
        http.expectNone('/api/customers/register');
        http.verify();
    });

    it('returns to verification if email verification is lost before submitting', async () => {
        const user = {emailVerified: true, reload: vi.fn().mockResolvedValue(undefined)};
        const {component, navigate, http} = setup(user);
        await vi.waitFor(() => expect(component.ready()).toBe(true));
        user.emailVerified = false;
        await component.complete({invalid: false} as NgForm);
        expect(navigate).toHaveBeenCalledWith(['/verify-email']);
        expect(component.loading()).toBe(false);
        http.expectNone('/api/customers/register');
        http.verify();
    });

    it('shows verification guidance when the backend rejects incomplete verification', async () => {
        const user = {emailVerified: true, reload: vi.fn().mockResolvedValue(undefined),
            getIdToken: vi.fn().mockResolvedValue('token')};
        const {component, http} = setup(user);
        await vi.waitFor(() => expect(component.ready()).toBe(true));
        const pending = component.complete({invalid: false} as NgForm);
        let requests: ReturnType<typeof http.match> = [];
        await vi.waitFor(() => {
            requests = http.match('/api/customers/register');
            expect(requests).toHaveLength(1);
        });
        requests[0].flush(null, {status: 403, statusText: 'Forbidden'});
        await pending;
        expect(component.error()).toBeTruthy();
        expect(component.loading()).toBe(false);
        http.verify();
    });
});
