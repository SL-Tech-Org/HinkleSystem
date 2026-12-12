import { LanguageService } from '../i18n/language.service';
import { inject, Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';

type CalendarDay = { date: string; number: number; disabled: boolean };

@Component({
  selector: 'lib-availability-calendar',
  standalone: true,
  templateUrl: './availability-calendar.html',
  styleUrl: './availability-calendar.css',
})
export class AvailabilityCalendar implements OnChanges {
    readonly i18n = inject(LanguageService);
  @Input({ required: true }) selectedDate = '';
  @Input() minDate = this.toDateString(new Date());
  @Output() readonly dateSelected = new EventEmitter<string>();

  get weekdays(): string[] {
    return Array.from({ length: 7 }, (_, day) =>
      new Date(2024, 0, day + 1).toLocaleDateString(this.i18n.locale(), { weekday: 'short' }));
  }
  visibleMonth = this.firstOfMonth(new Date());

  ngOnChanges(): void {
    if (!this.selectedDate) return;
    const [year, month] = this.selectedDate.split('-').map(Number);
    this.visibleMonth = new Date(year, month - 1, 1);
  }

  get monthLabel(): string {
    return this.visibleMonth.toLocaleDateString(this.i18n.locale(), { month: 'long', year: 'numeric' });
  }

  get canGoPrevious(): boolean {
    return this.visibleMonth > this.firstOfMonth(new Date());
  }

  get days(): (CalendarDay | null)[] {
    const year = this.visibleMonth.getFullYear();
    const month = this.visibleMonth.getMonth();
    const offset = (this.visibleMonth.getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    const days: (CalendarDay | null)[] = Array(offset).fill(null);
    for (let number = 1; number <= count; number++) {
      const date = this.toDateString(new Date(year, month, number));
      days.push({ date, number, disabled: date < this.minDate });
    }
    return days;
  }

  changeMonth(offset: number): void {
    const nextMonth = new Date(this.visibleMonth.getFullYear(), this.visibleMonth.getMonth() + offset, 1);
    if (nextMonth < this.firstOfMonth(new Date())) return;
    this.visibleMonth = nextMonth;
    const today = new Date();
    const date = nextMonth.getFullYear() === today.getFullYear() && nextMonth.getMonth() === today.getMonth()
      ? this.minDate
      : this.toDateString(nextMonth);
    this.dateSelected.emit(date);
  }

  selectDate(day: CalendarDay): void {
    if (!day.disabled) this.dateSelected.emit(day.date);
  }

  private firstOfMonth(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  private toDateString(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
