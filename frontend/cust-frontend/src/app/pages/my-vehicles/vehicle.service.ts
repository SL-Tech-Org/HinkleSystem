import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SavedVehicle, VehicleRequest } from './vehicle.model';

export interface CustomerProfileRequest {
    firstName: string;
    lastName: string;
    phoneNumber: string;
}

@Injectable({ providedIn: 'root' })
export class VehicleService {
    private readonly http = inject(HttpClient);
    private readonly url = '/api/customers/me/vehicles';

    getMyVehicles(): Observable<SavedVehicle[]> {
        return this.http.get<SavedVehicle[]>(this.url);
    }

    addVehicle(vehicle: VehicleRequest): Observable<SavedVehicle> {
        return this.http.post<SavedVehicle>(this.url, vehicle);
    }

    updateVehicle(id: string, vehicle: VehicleRequest): Observable<SavedVehicle> {
        return this.http.put<SavedVehicle>(`${this.url}/${encodeURIComponent(id)}`, vehicle);
    }

    removeVehicle(id: string): Observable<void> {
        return this.http.delete<void>(`${this.url}/${encodeURIComponent(id)}`);
    }

    completeProfile(profile: CustomerProfileRequest): Observable<unknown> {
        return this.http.post('/api/customers/register', profile);
    }
}
