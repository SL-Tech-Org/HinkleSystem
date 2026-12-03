import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OfferedServices } from '../cust-frontend/src/app/offered-services';
import { expect, it } from 'vitest';

for (const status of [200, 404]) {
  it('shows service details or an unavailable message (' + status + ')', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    const fixture = TestBed.createComponent(OfferedServices);
    const http = TestBed.inject(HttpTestingController);

    http.expectOne('/api/services').flush([
      {id: 1, name: 'Exterior wash', summary: 'Body and wheels'},
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Body and wheels');
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.textContent?.trim()).toBe('Exterior wash');
    button.click();

    http.expectOne('/api/services/1').flush(
      {name: 'Exterior wash', description: 'Includes a hand dry.'},
      {status, statusText: status === 200 ? 'OK' : 'Not Found'}
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(status === 200
    ? 'Includes a hand dry.'
    : 'This service is no longer available or could not be found.');
    http.verify();
  });
}