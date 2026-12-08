import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CreateServiceRequest, ServiceResponse } from './service.model';
@Injectable({ providedIn: 'root' })
export class ServiceManagementService {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = '/api/services';
    getAllServices(): Observable<ServiceResponse[]> {
        return this.http.get<ServiceResponse[]>(`${this.apiUrl}/manage`);
    }
    createService(request: CreateServiceRequest): Observable<ServiceResponse> {
        return this.http.post<ServiceResponse>(this.apiUrl, request);
    }
}
