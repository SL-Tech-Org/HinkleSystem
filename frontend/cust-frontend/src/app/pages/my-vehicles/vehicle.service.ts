import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { SavedVehicle, VehicleRequest } from './vehicle.model';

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
}
