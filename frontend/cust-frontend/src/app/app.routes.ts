import { Routes } from '@angular/router';

import {
    Login,
    AccessDenied,
    Role,
    roleGuard
} from 'shared';

import { Home } from './pages/home/home';
import { Registration } from './pages/registration/registration';

export const routes: Routes = [
    {
        path: '',
        component: Home
    },
    {
        path: 'login',
        component: Login,
        data: {
            portalType: 'CUSTOMER'
        }
    },
    
    {
        path: 'access-denied',
        component: AccessDenied
    },
    {
        path: 'customer-portal',
        // Protected compatibility routes; customers use the public layout.
        canActivate: [roleGuard],
        canActivateChild: [roleGuard],
        data: {
            roles: [Role.CUSTOMER]
        },
        children: [
            {
                path: '',
                component: Home,
                data: { roles: [Role.CUSTOMER] }
            },
            {
                path: 'booking',
                component: Home,
                data: { roles: [Role.CUSTOMER] }
            }
        ]
    },
    {
        path: 'registration',
        component: Registration,
        data: {
            portalType: 'CUSTOMER'
        }
    }
];
