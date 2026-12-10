import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CreateServiceRequest, ServiceResponse, UpdateServiceRequest } from './service.model';
@Injectable({ providedIn: 'root' })
export class ServiceManagementService {
    private readonly http = inject(HttpClient);
    private readonly apiUrl = '/api/services';
    getAllServices(): Observable<ServiceResponse[]> {
        return this.http.get<ServiceResponse[]>(`${this.apiUrl}/manage`);
    }
    updateService(id: string, request: UpdateServiceRequest): Observable<ServiceResponse> {
        return this.http.put<ServiceResponse>(this.apiUrl + '/' + id, request);
    }

    setServiceActive(id: string, active: boolean): Observable<void> {
        const action = active ? 'activate' : 'deactivate';
        return this.http.patch<void>(this.apiUrl + '/' + id + '/' + action, null);
    }

    createService(request: CreateServiceRequest): Observable<ServiceResponse> {
        return this.http.post<ServiceResponse>(this.apiUrl, request);
    }
}
