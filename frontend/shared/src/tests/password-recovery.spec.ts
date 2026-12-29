import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgForm } from '@angular/forms';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ForgotPassword } from '../lib/auth/password-recovery/forgot-password';

describe('ForgotPassword', () => {
    let component: ForgotPassword;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [ForgotPassword],
            providers: [provideHttpClient(), provideHttpClientTesting()]
        });
        component = TestBed.createComponent(ForgotPassword).componentInstance;
        http = TestBed.inject(HttpTestingController);
    });

    afterEach(() => http.verify());

    it('shows the neutral confirmation after a successful request', async () => {
        component.email = '  customer@example.com  ';
        const pending = component.request({invalid: false} as NgForm);
        const request = http.expectOne(req =>
            req.url === '/api/auth/password-reset' && req.method === 'POST');
        expect(request.request.body).toEqual({email: 'customer@example.com'});
        request.flush(null, {status: 204, statusText: 'No Content'});
        await pending;
        expect(component.sent()).toBe(true);
        expect(component.failed()).toBe(false);
    });
});
