import { LanguageService } from '../i18n/language.service';
import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Component({
    selector: 'lib-health-status',
    templateUrl: './health-status.html',
    styleUrl: './health-status.css',
})
export class HealthStatus {
    readonly i18n = inject(LanguageService);
    protected readonly status = signal('Connecting…');

    constructor() {
        inject(HttpClient)
            .get<{ status: string }>('/actuator/health')
            .subscribe({
                next: result => this.status.set(
                    result.status === 'UP'
                        ? 'Connected'
                        : 'Service unavailable'
                ),
                error: () => this.status.set('Service unavailable'),
            });
    }
}