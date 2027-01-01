import { Routes } from '@angular/router';
import {
    authGuard,
    Login,
    ForgotPassword,
    ResetPassword,
    AccessDenied,
    Role,
    roleGuard,
} from 'shared';

import { Home } from './pages/home/home';
import { ServicesPage } from './pages/services/services-page';
import { AppointmentAvailabilityPage } from './pages/appointment-availability/appointment-availability';
import { Registration } from './pages/registration/registration';
import { MyVehicles } from './pages/my-vehicles/my-vehicles';
import { MyAppointments } from './pages/my-appointments/my-appointments';
import { ServiceDetailsPage } from './pages/services/serviceDetails/service-details';
import { EmailVerification } from './pages/email-verification/email-verification';
import { CompleteRegistration } from './pages/registration/complete-registration';

export const routes: Routes = [
    {
        path: '',
        component: Home,
    },
    {
        path: 'services',
        component: ServicesPage,
    },
    {
        path: 'login',
        component: Login,
        data: {
            portalType: 'CUSTOMER',
        },
    },
    { path: 'forgot-password', component: ForgotPassword },
    { path: 'reset-password', component: ResetPassword, data: { portalType: 'CUSTOMER' } },
    { path: 'complete-registration', component: CompleteRegistration },
    {
        path: 'appointments/availability',
        component: AppointmentAvailabilityPage,
        canActivate: [authGuard],
    },
    {
        path: 'access-denied',
        component: AccessDenied,
    },
    {
        path: 'customer-portal',
        canActivate: [roleGuard],
        canActivateChild: [roleGuard],
        data: {
            roles: [Role.CUSTOMER],
        },
        children: [
            {
                path: '',
                component: Home,
                data: { roles: [Role.CUSTOMER] },
            },
            {
                path: 'booking',
                component: Home,
                data: { roles: [Role.CUSTOMER] },
            },
            {
                path: 'vehicles',
                component: MyVehicles,
                data: { roles: [Role.CUSTOMER] },
            },
            {
                path: 'appointments',
                component: MyAppointments,
                data: { roles: [Role.CUSTOMER] },
            },
        ],
    },
    {
        path: 'register',
        component: Registration,
        data: {
            portalType: 'CUSTOMER',
        },

    },
    {
        path: 'verify-email',
        component: EmailVerification,
    },
    {
    path: 'services/:slug', 
    component: ServiceDetailsPage 
    },
];
