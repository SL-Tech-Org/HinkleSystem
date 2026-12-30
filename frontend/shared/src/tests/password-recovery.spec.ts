import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgForm } from '@angular/forms';
import { Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { FirebaseError } from 'firebase/app';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ForgotPassword } from '../lib/auth/password-recovery/forgot-password';
import { PASSWORD_RESET_ACTIONS, ResetPassword } from '../lib/auth/password-recovery/reset-password';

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
        http.expectOne(req => req.url === '/api/auth/password-reset').flush(null,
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
    let portalType: 'CUSTOMER' | 'STAFF';
    let actions: {verify: ReturnType<typeof vi.fn>; confirm: ReturnType<typeof vi.fn>};

    beforeEach(() => {
        vi.clearAllMocks();
        fragment = 'oobCode=' + code;
        portalType = 'CUSTOMER';
        replaceState = vi.fn();
        actions = {verify: vi.fn(), confirm: vi.fn()};
        TestBed.configureTestingModule({
            imports: [ResetPassword],
            providers: [
                {provide: PASSWORD_RESET_ACTIONS, useValue: actions},
                {provide: ActivatedRoute, useValue: {snapshot: {
                    queryParamMap: {get: () => 'en'}, get fragment() { return fragment; },
                    get data() { return {portalType}; }
                }}},
                {provide: Location, useValue: {replaceState}}
            ]
        });
    });

    function createComponent(): void {
        fixture = TestBed.createComponent(ResetPassword);
        component = fixture.componentInstance;
    }

    it('rejects a missing reset code and removes it from browser history', () => {
        fragment = null;
        createComponent();
        fixture.detectChanges();
        expect(component.state()).toBe('invalid');
        expect(replaceState).toHaveBeenCalledWith('/reset-password', 'lang=en');
        expect(actions.verify).not.toHaveBeenCalled();
    });

    it('rejects an expired link', async () => {
        actions.verify.mockRejectedValueOnce(new FirebaseError('auth/expired-action-code', 'Expired'));
        createComponent();
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('invalid'));
    });

    it('validates confirmation and changes a password only once', async () => {
        actions.verify.mockResolvedValueOnce('customer@example.com');
        actions.confirm.mockResolvedValueOnce(undefined);
        createComponent();
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('ready'));
        component.password = 'NewPassword1';
        component.confirmation = 'Different1';
        await component.submit({invalid: false} as NgForm);
        expect(component.mismatch()).toBe(true);
        expect(actions.confirm).not.toHaveBeenCalled();
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
            .toContain('Passwords');
        component.confirmation = 'NewPassword1';
        await component.submit({invalid: false} as NgForm);
        expect(actions.confirm).toHaveBeenCalledWith(code, 'NewPassword1');
        expect(component.state()).toBe('success');
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role="status"]').textContent)
            .toContain('password has been changed');
        await component.submit({invalid: false} as NgForm);
        expect(actions.confirm).toHaveBeenCalledTimes(1);
    });

    it.each(['CUSTOMER', 'STAFF'] as const)('shows only the local login button for %s', async portal => {
        portalType = portal;
        actions.verify.mockResolvedValueOnce('account@example.com');
        actions.confirm.mockResolvedValueOnce(undefined);
        createComponent();
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('ready'));
        component.password = component.confirmation = 'NewPassword1';
        await component.submit({invalid: false} as NgForm);
        fixture.detectChanges();

        const links = fixture.nativeElement.querySelectorAll('a');
        expect(links).toHaveLength(1);
        expect(links[0].getAttribute('href')).toBe('/login');
        expect(links[0].textContent.trim()).toBe('Return to ' + portal.toLowerCase() + ' login');
    });

    it('rejects a used code when saving the new password', async () => {
        actions.verify.mockResolvedValueOnce('customer@example.com');
        actions.confirm.mockRejectedValueOnce(new FirebaseError('auth/invalid-action-code', 'Used'));
        createComponent();
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('ready'));
        component.password = component.confirmation = 'NewPassword1';
        await component.submit({invalid: false} as NgForm);
        expect(component.state()).toBe('invalid');
    });

    it('shows a retryable error for a temporary failure', async () => {
        actions.verify.mockResolvedValueOnce('customer@example.com');
        actions.confirm.mockRejectedValueOnce(new Error('Network'));
        createComponent();
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.state()).toBe('ready'));
        component.password = component.confirmation = 'NewPassword1';
        await component.submit({invalid: false} as NgForm);
        expect(component.failed()).toBe(true);
        expect(component.state()).toBe('ready');
        expect(component.loading()).toBe(false);
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
            .toContain('Could not reset');
    });
});
