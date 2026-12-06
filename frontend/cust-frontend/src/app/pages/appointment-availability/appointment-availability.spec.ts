import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppointmentAvailabilityService,
  AvailabilityResponse,
  AvailabilitySlot,
  ServiceOption,
} from './appointment-availability.service';
import { AppointmentAvailabilityPage } from './appointment-availability';

describe('AppointmentAvailabilityPage', () => {
  const services: ServiceOption[] = [
    { id: 3, name: 'Exterior wash', durationMinutes: 30 },
    { id: 4, name: 'Interior cleaning', durationMinutes: 45 },
  ];
  const slots: AvailabilitySlot[] = [
    { startsAt: '2030-05-14T09:00:00', endsAt: '2030-05-14T09:30:00', available: true, availableCapacity: 1 },
    { startsAt: '2030-05-14T09:30:00', endsAt: '2030-05-14T10:00:00', available: false, availableCapacity: 0 },
  ];
  let api: {
    getServices: ReturnType<typeof vi.fn>;
    getAvailability: ReturnType<typeof vi.fn>;
  };
  let fixture: ComponentFixture<AppointmentAvailabilityPage>;

  beforeEach(async () => {
    api = {
      getServices: vi.fn(() => of(services)),
      getAvailability: vi.fn((serviceId: number, date: string) => of({
        serviceId,
        date,
        durationMinutes: services.find(service => service.id === serviceId)?.durationMinutes ?? 30,
        slots,
      } satisfies AvailabilityResponse)),
    };
    await TestBed.configureTestingModule({
      imports: [AppointmentAvailabilityPage],
      providers: [
        provideRouter([]),
        { provide: AppointmentAvailabilityService, useValue: api },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppointmentAvailabilityPage);
    fixture.detectChanges();
  });

  it('renders slots and disables times with no capacity', () => {
    const timeButtons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.time');

    expect(timeButtons).toHaveLength(2);
    expect(timeButtons[0].disabled).toBe(false);
    expect(timeButtons[1].disabled).toBe(true);
  });

  it('refreshes availability when the selected service changes', () => {
    const initialDate = api.getAvailability.mock.calls[0][1] as string;
    const serviceSelect = (fixture.nativeElement as HTMLElement).querySelector('#service') as HTMLSelectElement;
    serviceSelect!.value = '4';
    serviceSelect!.dispatchEvent(new Event('change'));

    expect(api.getAvailability).toHaveBeenLastCalledWith(4, initialDate);
  });

  it('refreshes availability when the selected date changes', () => {
    const initialDate = api.getAvailability.mock.calls[0][1] as string;
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click();
    const [, refreshedDate] = api.getAvailability.mock.calls.at(-1) as [number, string];

    expect(refreshedDate).not.toBe(initialDate);
  });

  it('allows selecting an available slot and keeps continue disabled until selection', () => {
    const host = fixture.nativeElement as HTMLElement;
    const continueButton = host.querySelector<HTMLButtonElement>('.continue-button');
    const availableSlot = host.querySelector<HTMLButtonElement>('.time:not(:disabled)');

    expect(continueButton!.disabled).toBe(true);
    availableSlot!.click();
    fixture.detectChanges();

    expect(continueButton!.disabled).toBe(false);
  });
});
