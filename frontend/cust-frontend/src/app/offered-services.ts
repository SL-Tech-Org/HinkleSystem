import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';

interface ServiceSummary {
  id: number;
  name: string;
  summary: string;
}

interface ServiceDetails {
  name: string;
  description: string;
}

@Component({
  selector: 'app-offered-services',
  template: `
    <section aria-labelledby="services-heading">
      <h2 id="services-heading">Car wash services</h2>

      @if (details(); as service) {
        <h3>{{ service.name }}</h3>
        <p>{{ service.description }}</p>
        <button type="button" (click)="loadServices()">Back to services</button>
      } @else {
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
      }
    </section>
  `,


  styles: `
    section {
      max-width: 1200px;
      margin: 0 auto;
      padding: clamp(2rem, 6vw, 5rem) 1.5rem;
    }

    h2 {
      margin: 0 0 2rem;
      color: #102746;
      font-size: clamp(2rem, 4vw, 3.25rem);
      line-height: 1.1;
    }

    .service-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
      gap: 2rem;
      align-items: start;
    }

    .service-card {
      display: block;
      width: 100%;
      min-width: 0;
      padding: 0 0 1rem;
      border: 0;
      border-bottom: 2px solid #dbe1e8;
      background: transparent;
      color: #102746;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }

    .service-photo {
      display: block;
      width: 100%;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      border-radius: 6px;
      background: #eef2f6;
    }

    .service-photo img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .service-photo img[hidden] {
      display: none;
    }

    .service-name,
    .service-summary {
      display: block;
    }

    .service-name {
      margin-top: 1rem;
      font-size: 1.35rem;
      line-height: 1.25;
    }

    .service-summary {
      margin-top: 0.5rem;
      color: #525866;
      line-height: 1.5;
    }

    .service-card:hover,
    .service-card[aria-pressed='true'] {
      border-bottom-color: #102746;
    }

    .service-card:focus-visible {
      outline: 2px solid #102746;
      outline-offset: 4px;
    }
  `,


})
export class OfferedServices {
  private readonly http = inject(HttpClient);
  protected readonly services = signal<ServiceSummary[]>([]);
  protected readonly selectedServiceId = signal<number | null>(null);
  protected readonly details = signal<ServiceDetails | null>(null);
  protected readonly message = signal('');
  protected readonly loadingDetails = signal(false);

   protected readonly serviceImages: Record<string, string> = {
    'Exterior wash': '/images/exterior-wash.jpg',
    'Interior cleaning': '/images/interior-cleaning.png',
    'Interior & exterior': '/images/interior-exterior.jpg',
  };

  constructor() { 
    this.loadServices();
  }

  protected loadServices() {
    this.details.set(null);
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

    protected openService(id: number) {
    this.loadingDetails.set(true);
    this.message.set('Loading service details…');

    this.http.get<ServiceDetails>(`/api/services/${id}`).subscribe({
      next: service => {
        this.details.set(service);
        this.loadingDetails.set(false);
      },
      error: error => {
        this.loadingDetails.set(false);
        this.message.set(error.status === 404
          ? 'This service is no longer available or could not be found.'
          : 'Could not load service details. Please try again later.');
      },
    });
  }
}