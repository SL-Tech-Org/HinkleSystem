import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AvailabilityCalendar } from '../lib/calendar/availability-calendar';

describe('AvailabilityCalendar', () => {
  let fixture: ComponentFixture<AvailabilityCalendar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AvailabilityCalendar] }).compileComponents();
    fixture = TestBed.createComponent(AvailabilityCalendar);
    fixture.componentRef.setInput('selectedDate', '2030-05-14');
    fixture.componentRef.setInput('minDate', '2030-05-14');
    fixture.detectChanges();
  });

  it('renders the selected month and disables dates before the minimum date', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('strong')?.textContent).toContain('May 2030');
    expect(host.querySelector<HTMLButtonElement>('[aria-label="2030-05-13"]')?.disabled).toBe(true);
    expect(host.querySelector<HTMLButtonElement>('[aria-label="2030-05-14"]')?.classList.contains('selected')).toBe(true);
  });

  it('emits the chosen date', () => {
    const selected = vi.fn();
    fixture.componentInstance.dateSelected.subscribe(selected);

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="2030-05-15"]')!.click();

    expect(selected).toHaveBeenCalledWith('2030-05-15');
  });

  it('emits the first bookable date when navigating to another month', () => {
    const selected = vi.fn();
    fixture.componentInstance.dateSelected.subscribe(selected);

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[aria-label="Next month"]')!.click();

    expect(selected).toHaveBeenCalledWith('2030-06-01');
  });
});
