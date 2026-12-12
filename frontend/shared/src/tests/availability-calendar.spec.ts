import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AvailabilityCalendar } from '../lib/calendar/availability-calendar';

describe('AvailabilityCalendar', () => {
  let fixture: ComponentFixture<AvailabilityCalendar>;

  beforeEach(async () => {
    localStorage.setItem('hinkle.language', 'en');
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

  it('returns to the first eligible day of the current month and stops there', () => {
    vi.setSystemTime(new Date(2030, 4, 14, 12));
    try {
      fixture.componentRef.setInput('selectedDate', '2030-06-01');
      fixture.detectChanges();
      const selected = vi.fn();
      fixture.componentInstance.dateSelected.subscribe(selected);
      const previous = (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('[aria-label="Previous month"]')!;

      previous.click();
      fixture.detectChanges();
      expect(selected).toHaveBeenCalledExactlyOnceWith('2030-05-14');
      expect(previous.disabled).toBe(true);
      previous.dispatchEvent(new MouseEvent('click'));
      expect(selected).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not emit a disabled day or reset the visible month for an empty input', () => {
    const selected = vi.fn();
    fixture.componentInstance.dateSelected.subscribe(selected);
    const host = fixture.nativeElement as HTMLElement;
    host.querySelector('[aria-label="2030-05-13"]')!.dispatchEvent(new MouseEvent('click'));
    fixture.componentRef.setInput('selectedDate', '');
    fixture.detectChanges();

    expect(selected).not.toHaveBeenCalled();
    expect(host.querySelector('strong')?.textContent).toContain('May 2030');
  });

});
