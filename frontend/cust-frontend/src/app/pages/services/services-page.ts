import { Component } from '@angular/core';
import { PublicFooter, PublicNavbar } from 'shared';
import { ServiceCatalog } from './service-catalog';

@Component({
    selector: 'app-services-page',
    standalone: true,
    imports: [PublicNavbar, ServiceCatalog, PublicFooter],
    styles: `
        h1 {
            margin: 0 0 40px;
            font-size: clamp(36px, 4.2vw, 68px);
            line-height: 1.08;
            letter-spacing: -0.04em;
        }
    `,
    template: `
        <lib-public-navbar />

        <main>
            <app-service-catalog [showDescriptions]="true">
                <div class="section-heading">
                    <h1>Our services</h1>
                </div>
            </app-service-catalog>
        </main>

        <lib-public-footer />
    `
})
export class ServicesPage {}