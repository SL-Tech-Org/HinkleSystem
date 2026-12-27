import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { from, switchMap } from 'rxjs';
import { AuthService } from './auth';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
    const authService = inject(AuthService);

    if (!request.url.startsWith('/api/') || request.headers.has('Authorization')) {
        return next(request);
    }

    return from(authService.waitForAuth()).pipe(
        switchMap(() => from(authService.getToken())),
        switchMap(token => {
            if (!token) {
                return next(request);
            }

            const authenticatedRequest = request.clone({
                setHeaders: {
                    Authorization: `Bearer ${token}`
                }
            });

            return next(authenticatedRequest);
        })
    );
};
