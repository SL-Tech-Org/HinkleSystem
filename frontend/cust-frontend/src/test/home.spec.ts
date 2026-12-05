import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach } from 'vitest';
import { AuthService, AuthorizationService } from 'shared';
import { Home } from '../app/pages/home/home';

describe('Home', () => {

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [Home],
            providers: [
                provideRouter([]),
                {
                    provide: AuthService,
                    useValue: {
                        user: signal(null),
                        isAuthReady: signal(true)
                    }
                },
                {
                    provide: AuthorizationService,
                    useValue: { clear() {} }
                }
            ]
        }).compileComponents();
    });

    it('should create the homepage', () => {
        const fixture = TestBed.createComponent(Home);
        expect(fixture.componentInstance).toBeTruthy();
    });

    it('should display the public navbar and footer around the homepage content', () => {
        const fixture = TestBed.createComponent(Home);
        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelector('lib-public-navbar + main + lib-public-footer')
        ).not.toBeNull();
    });
});
