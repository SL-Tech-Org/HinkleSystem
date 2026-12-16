// import { HttpClient } from '@angular/common/http';
// import { Injectable, inject } from '@angular/core';
// import { Observable } from 'rxjs';
// import { CustomerAppointment } from './appointment.model';


// @Injectable({ providedIn: 'root' })
// export class CustomerAppointmentService {
//     private readonly http = inject(HttpClient);

//     getMyAppointments(): Observable<CustomerAppointment[]> {
//         return this.http.get<CustomerAppointment[]>('/api/appointments');

        
//     }
// }

import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CustomerAppointment } from './appointment.model';

@Injectable({ providedIn: 'root' })
export class CustomerAppointmentService {
    private readonly http = inject(HttpClient);

    getMyAppointments(): Observable<CustomerAppointment[]> {
        return this.http.get<CustomerAppointment[]>('/api/appointments');
    }

    cancelAppointment(id: number, reason: string): Observable<unknown> {
        return this.http.post<unknown>(
            `/api/appointments/${id}/cancellation`,
            { reason }
        );
    }
}

