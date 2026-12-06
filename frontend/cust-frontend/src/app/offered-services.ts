import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { PublicNavbar } from 'shared';

interface ServiceSummary {
  id: number;
  name: string;
  summary: string;
}



@Component({
  selector: 'app-offered-services',
  imports: [PublicNavbar],
   template: `
   <lib-public-navbar />
    <section aria-labelledby="services-heading">
      <h2 id="services-heading">Car wash services</h2>
      <p aria-live="polite">{{ message() }}</p>

      @if (services().length) {
        <div class="service-grid">
          @for (service of services(); track service.id) {
            <button
              type="button"
              class="service-card"
              [attr.aria-pressed]="selectedServiceId() === service.id"
              (click)="selectedServiceId.set(service.id)"
            >
              <span class="service-photo">
                @if (serviceImages[service.name]; as image) {
                  <img #photo [src]="image" alt="" (error)="photo.hidden = true" />
                }
              </span>

              <strong class="service-name">{{ service.name }}</strong>
              <span class="service-summary">{{ service.summary }}</span>
            </button>
          }
        </div>
      }
    </section>
  `,


  styleUrl: './offered-services.css',


})
export class OfferedServices {
  private readonly http = inject(HttpClient);
  protected readonly services = signal<ServiceSummary[]>([]);
  protected readonly selectedServiceId = signal<number | null>(null);
  protected readonly message = signal('');

protected readonly serviceImages: Record<string, string> = {
  'Exterior Wash': '/images/services/hand-exterior-wash.png',
  'Interior & Exterior Wash': '/images/services/interior-cleaning.png',
  'Floor Mat Shampooing': '/images/services/floor-mat-shampooing.png',
  'Full Shampoo (Seats & Floor Mats)': '/images/services/full-shampoo.png',
  'Leather Cleaning & Treatment': '/images/services/leather-cleaning-and-treatment.png',
  'Full Interior & Exterior Detailing': '/images/services/full-interior-and-exterior-detailing.png',
  'Salt Stain Removal (per item)': '/images/services/salt-stain-removal.png',
  'Professional Waxing': '/images/services/professional-waxing.png',
  'Engine Cleaning': '/images/services/engine-cleaning.png',
  'Headlight Polishing': '/images/services/headlight-polishing.png',
  'Exterior Decontamination': '/images/services/exterior-decontamination.png',
  'Rim Cleaning (per wheel)': '/images/services/wheel-and-tire-cleaning.png',
  'Spot Stain Removal (per spot)': '/images/services/spot-stain-removal.png',
  'Paint Touch-Up': '/images/services/paint-touch-up.png',
};

  constructor() {
    this.loadServices();
  }

  protected loadServices() {
    this.services.set([]);
    this.message.set('Loading services…');

    this.http.get<ServiceSummary[]>('/api/services').subscribe({
      next: services => {
        this.services.set(services);
        this.message.set(services.length ? '' : 'No car wash services are currently available.');
      },
      error: () => this.message.set('Could not load car wash services. Please try again later.'),
    });
  }
}