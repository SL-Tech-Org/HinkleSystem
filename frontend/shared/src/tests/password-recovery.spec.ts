import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgForm } from '@angular/forms';
import { Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ForgotPassword } from '../lib/auth/password-recovery/forgot-password';
import { ResetPassword } from '../lib/auth/password-recovery/reset-password';

vi.mock('firebase/auth', async importOriginal => ({
    ...(await importOriginal<typeof import('firebase/auth')>()),
    verifyPasswordResetCode: vi.fn(),
    confirmPasswordReset: vi.fn()
}));

describe('ForgotPassword', () => {
    let component: ForgotPassword;
    let http: HttpTestingController;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [ForgotPassword],
            providers: [provideHttpClient(), provideHttpClientTesting()]
        });
        const fixture = TestBed.createComponent(ForgotPassword);
        component = fixture.componentInstance;
        fixture.detectChanges();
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

    it('shows an error when the request cannot be delivered', async () => {
        component.email = 'customer@example.com';
        const pending = component.request({invalid: false} as NgForm);
        http.expectOne('/api/auth/password-reset?language=fr').flush(null,
            {status: 503, statusText: 'Service Unavailable'});
        await pending;
        expect(component.failed()).toBe(true);
        expect(component.sent()).toBe(false);
        expect(component.loading()).toBe(false);
    });

    it('does not submit an invalid form or duplicate a pending request', async () => {
        await component.request({invalid: true} as NgForm);
        http.expectNone('/api/auth/password-reset');
        component.email = 'customer@example.com';
        const pending = component.request({invalid: false} as NgForm);
        await component.request({invalid: false} as NgForm);
        const requests = http.match(req => req.url === '/api/auth/password-reset');
        expect(requests).toHaveLength(1);
        requests[0].flush(null, {status: 204, statusText: 'No Content'});
        await pending;
    });
});

describe('ResetPassword', () => {
    const code = 'valid-code';
    let component: ResetPassword;
    let fixture: ComponentFixture<ResetPassword>;
    let replaceState: ReturnType<typeof vi.fn>;
    let fragment: string | null;

    beforeEach(() => {
        vi.clearAllMocks();
        fragment = 'oobCode=' + code;
        replaceState = vi.fn();
        TestBed.configureTestingModule({
            imports: [ResetPassword],
            providers: [
                {provide: ActivatedRoute, useValue: {snapshot: {
                    queryParamMap: {get: () => 'en'}, get fragment() { return fragment; }
                }}},
                {provide: Location, useValue: {replaceState}}
            ]
        });
        fixture = TestBed.createComponent(ResetPassword);
        component = fixture.componentInstance;
    });

    it('rejects a missing reset code and removes it from browser history', () => {
        fragment = null;
        fixture.detectChanges();
        expect(component.state()).toBe('invalid');
        expect(replaceState).toHaveBeenCalledWith('/reset-password', 'lang=en');
        expect(verifyPasswordResetCode).not.toHaveBeenCalled();
    });

    it('rejects an expired link', async () => {
        vi.mocked(verifyPasswordResetCode).mockRejectedValueOnce(new FirebaseError('auth/expired-action-code', 'Expired'));
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('invalid'));
    });

    it('validates confirmation and changes a password only once', async () => {
        vi.mocked(verifyPasswordResetCode).mockResolvedValueOnce('customer@example.com');
        vi.mocked(confirmPasswordReset).mockResolvedValueOnce(undefined);
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('ready'));
        component.password = 'NewPassword1';
        component.confirmation = 'Different1';
        await component.submit({invalid: false} as NgForm);
        expect(component.mismatch()).toBe(true);
        expect(confirmPasswordReset).not.toHaveBeenCalled();
        component.confirmation = 'NewPassword1';
        await component.submit({invalid: false} as NgForm);
        expect(confirmPasswordReset).toHaveBeenCalledWith(expect.anything(), code, 'NewPassword1');
        expect(component.state()).toBe('success');
        await component.submit({invalid: false} as NgForm);
        expect(confirmPasswordReset).toHaveBeenCalledTimes(1);
    });

    it('rejects a used code when saving the new password', async () => {
        vi.mocked(verifyPasswordResetCode).mockResolvedValueOnce('customer@example.com');
        vi.mocked(confirmPasswordReset).mockRejectedValueOnce(new FirebaseError('auth/invalid-action-code', 'Used'));
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('ready'));
        component.password = component.confirmation = 'NewPassword1';
        await component.submit({invalid: false} as NgForm);
        expect(component.state()).toBe('invalid');
    });

    it('shows a retryable error for a temporary failure', async () => {
        vi.mocked(verifyPasswordResetCode).mockResolvedValueOnce('customer@example.com');
        vi.mocked(confirmPasswordReset).mockRejectedValueOnce(new Error('Network'));
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('ready'));
        component.password = component.confirmation = 'NewPassword1';
        await component.submit({invalid: false} as NgForm);
        expect(component.failed()).toBe(true);
        expect(component.state()).toBe('ready');
        expect(component.loading()).toBe(false);
    });
});
