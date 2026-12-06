import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { OfferedServices } from './offered-services';
import { expect, it } from 'vitest';
import { provideRouter } from '@angular/router';


  it('shows offered services and highlights the selected card', () => {
  TestBed.configureTestingModule({
    
  providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
  });
  const fixture = TestBed.createComponent(OfferedServices);
  
  const http = TestBed.inject(HttpTestingController);



  http.expectOne('/api/services').flush([

    { id: 1, name: 'Exterior wash', summary: 'Body and wheels' },
  ]);
  fixture.detectChanges();




  const card = fixture.nativeElement.querySelector('.service-card');

  expect(card.querySelector('.service-name').textContent.trim()).toBe('Exterior wash');

  expect(card.querySelector('.service-summary').textContent.trim()).toBe('Body and wheels');
  expect(card.getAttribute('aria-pressed')).toBe('false');





  card.click();
  fixture.detectChanges();

  
  expect(card.getAttribute('aria-pressed')).toBe('true');
  http.expectNone('/api/services/1');
  http.verify();
});
