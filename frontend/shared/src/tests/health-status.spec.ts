import { it, expect } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
    HttpTestingController,
    provideHttpClientTesting
} from '@angular/common/http/testing';
import { HealthStatus } from '../lib/health-status/health-status';

for (const [code, serviceStatus, expected] of [
    [200, 'UP', 'Connected'],
    [200, 'DOWN', 'Service unavailable'],
    [503, 'DOWN', 'Service unavailable']
] as const) {

    it('shows ' + expected + ' for HTTP ' + code + ' and status ' + serviceStatus, () => {
        localStorage.setItem('hinkle.language', 'en');
        TestBed.configureTestingModule({
            providers: [
                provideHttpClient(),
                provideHttpClientTesting()
            ]
        });

        const fixture = TestBed.createComponent(HealthStatus);

        TestBed.inject(HttpTestingController)
            .expectOne('/actuator/health')
            .flush(
                { status: serviceStatus },
                { status: code, statusText: String(code) }
            );

        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelector('[role=status]').textContent
        ).toBe(expected);
    });
}