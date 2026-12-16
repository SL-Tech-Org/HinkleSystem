import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ServiceSummary, ServiceDetails, Discount } from './service.model';


@Injectable({
    providedIn: 'root'
})
export class OfferedServiceService {

    private readonly http = inject(HttpClient);
    private readonly apiUrl = '/api/services';

    getAllActiveServices(): Observable<ServiceSummary[]> {
        return this.http.get<ServiceSummary[]>(this.apiUrl);
    }

    getServiceById(serviceId: string): Observable<ServiceDetails> {
        return this.http.get<ServiceDetails>(
            `${this.apiUrl}/${serviceId}`
        );
    }
    getAllDiscounts(): Observable<Discount[]> {
    return this.http.get<Discount[]>(`${this.apiUrl}/discounts`);
}
}