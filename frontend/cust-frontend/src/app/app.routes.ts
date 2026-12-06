import { Routes } from '@angular/router';
import { authGuard, Login } from 'shared';
import { Home } from './pages/home/home';
import { AppointmentAvailabilityPage } from './pages/appointment-availability/appointment-availability';

export const routes: Routes = [
    {
        path: '',
        component: Home,
    },
    {
        path: 'login',
        component: Login
    },
    {
        path: 'appointments/availability',
        component: AppointmentAvailabilityPage,
        canActivate: [authGuard]
    }
];
