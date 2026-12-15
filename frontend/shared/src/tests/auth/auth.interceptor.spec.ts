import { TestBed } from '@angular/core/testing';

import {
    HttpRequest,
    HttpResponse
} from '@angular/common/http';

import { firstValueFrom, of } from 'rxjs';

import {
    beforeEach,
    describe,
    expect,
    it,
    vi
} from 'vitest';

import { AuthService } from '../../lib/auth/auth';
import { authInterceptor } from '../../lib/auth/auth.interceptor';

describe('AuthInterceptor', () => {

    const authServiceMock = {
        waitForAuth: vi.fn(),
        getToken: vi.fn()
    };

    const next = vi.fn();

    beforeEach(() => {

        vi.resetAllMocks();

        authServiceMock.waitForAuth
            .mockResolvedValue(undefined);

        next.mockReturnValue(
            of(new HttpResponse({ status: 200 }))
        );

        TestBed.configureTestingModule({
            providers: [
                {
                    provide: AuthService,
                    useValue: authServiceMock
                }
            ]
        });
    });

    function sendRequest(
        url: string,
        method = 'GET'
    ) {

        const request = new HttpRequest(
            method,
            url,
            null
        );

        const response = TestBed.runInInjectionContext(
            () => authInterceptor(request, next)
        );

        return firstValueFrom(response);
    }

    it('should attach a Firebase token to API requests', async () => {

        authServiceMock.getToken.mockResolvedValue(
            'firebase-id-token'
        );

        await sendRequest('/api/auth/current-user');

        const forwardedRequest = next.mock.calls[0][0];

        expect(
            forwardedRequest.headers.get('Authorization')
        ).toBe('Bearer firebase-id-token');
    });

    it('should support authenticated POST requests', async () => {

        authServiceMock.getToken.mockResolvedValue(
            'firebase-id-token'
        );

        await sendRequest('/api/appointments', 'POST');

        const forwardedRequest = next.mock.calls[0][0];

        expect(forwardedRequest.method).toBe('POST');

        expect(
            forwardedRequest.headers.get('Authorization')
        ).toBe('Bearer firebase-id-token');
    });

    it('should allow guest API requests without a token', async () => {

        authServiceMock.getToken.mockResolvedValue(null);

        await sendRequest('/api/services');

        const forwardedRequest = next.mock.calls[0][0];

        expect(
            forwardedRequest.headers.has('Authorization')
        ).toBe(false);
    });

    it.each([
        'https://external.example.com/api/users',
        '//external.example.com/api/users',
        '/images/LogoForLightBg.svg',
        '/actuator/health',
        '/api-other/resource'
    ])('should not attach credentials to %s', async (url) => {

        authServiceMock.getToken.mockResolvedValue(
            'firebase-id-token'
        );

        await sendRequest(url);

        const forwardedRequest = next.mock.calls[0][0];

        expect(
            forwardedRequest.headers.has('Authorization')
        ).toBe(false);

        expect(
            authServiceMock.getToken
        ).not.toHaveBeenCalled();
    });

    it('should wait for Firebase before retrieving the token', async () => {

        authServiceMock.getToken.mockResolvedValue(
            'firebase-id-token'
        );

        await sendRequest('/api/auth/current-user');

        const waitOrder =
            authServiceMock.waitForAuth.mock.invocationCallOrder[0];

        const tokenOrder =
            authServiceMock.getToken.mock.invocationCallOrder[0];

        expect(waitOrder).toBeLessThan(tokenOrder);
    });

    it('should propagate token retrieval failures', async () => {

        authServiceMock.getToken.mockRejectedValue(
            new Error('Token retrieval failed')
        );

        await expect(
            sendRequest('/api/auth/current-user')
        ).rejects.toThrow('Token retrieval failed');

        expect(next).not.toHaveBeenCalled();
    });
});
