import { Routes } from '@angular/router';

import {
    Login,
    AccessDenied,
    EmptyWorkspace,
    PortalLayout,
    Role,
    roleGuard
} from 'shared';

import { Home } from './pages/home/home';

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
        component: PortalLayout,
        canActivate: [roleGuard],
        canActivateChild: [roleGuard],
        data: {
            roles: [Role.CUSTOMER]
        },
        children: [
            {
                path: '',
                component: EmptyWorkspace,
                data: { roles: [Role.CUSTOMER] }
            },
            {
                path: 'booking',
                component: EmptyWorkspace,
                data: { roles: [Role.CUSTOMER] }
            }
        ]
    }
];
