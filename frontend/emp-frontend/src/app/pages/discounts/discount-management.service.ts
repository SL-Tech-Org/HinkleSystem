import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DiscountRequest, DiscountResponse } from './discount.model';

@Injectable({ providedIn: 'root' })
export class DiscountManagementService {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = '/api/services/discounts';

    getAllDiscounts(): Observable<DiscountResponse[]> {
        return this.http.get<DiscountResponse[]>(this.apiUrl);
    }

    createDiscount(request: DiscountRequest): Observable<DiscountResponse> {
        return this.http.post<DiscountResponse>(this.apiUrl, request);
    }

    updateDiscount(
        id: string,
        request: DiscountRequest
    ): Observable<DiscountResponse> {
        return this.http.put<DiscountResponse>(`${this.apiUrl}/${id}`, request);
    }

    // deleteDiscount(id: string): Observable<void> {
    //     return this.http.delete<void>(`${this.apiUrl}/${id}`);
    // }

setDiscountActive(id: string, active: boolean): Observable<void> {
    return this.http.patch<void>(
        `${this.apiUrl}/${id}/active`,
        null,
        { params: { active: active.toString() } }
    );
}
deleteDiscount(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
}
}