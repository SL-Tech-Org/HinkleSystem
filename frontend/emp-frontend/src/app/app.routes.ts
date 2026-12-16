import { Routes } from '@angular/router';

import { Login, AccessDenied, EmptyWorkspace, PortalLayout, Role, roleGuard } from 'shared';
import { Dashboard } from './pages/dashboard/dashboard';
import { Services } from './pages/services/services';
import { Employees } from './pages/employees/employees';
import { WorkSchedule } from './pages/schedule/work-schedule';
import { Discounts } from './pages/discounts/discounts';

export const routes: Routes = [
    {
        path: '',
        redirectTo: 'login',
        pathMatch: 'full'
    },
    {
        path: 'login',
        component: Login,
        data: {
            portalType: 'STAFF',
            publicHomeUrl: 'http://localhost:4200'
        }
    },
    {
        path: 'access-denied',
        component: AccessDenied
    },
    {
        path: 'employee-portal',
        component: PortalLayout,
        canActivate: [roleGuard],
        canActivateChild: [roleGuard],
        data: {
            roles: [Role.EMPLOYEE]
        },
        children: [
            {
                path: '',
                component: Dashboard,
                data: { roles: [Role.EMPLOYEE] }
            },
            {
                path: 'schedule',
                component: WorkSchedule,
                data: { roles: [Role.EMPLOYEE] }
            },
            {
                path: 'appointments',
                component: EmptyWorkspace,
                data: { roles: [Role.EMPLOYEE] }
            }
        ]
    },
    {
        path: 'owner-portal',
        component: PortalLayout,
        canActivate: [roleGuard],
        canActivateChild: [roleGuard],
        data: {
            roles: [Role.OWNER]
        },
        children: [
            {
                path: '',
                component: Dashboard,
                data: { roles: [Role.OWNER] }
            },
            {
                path: 'appointments',
                component: EmptyWorkspace,
                data: { roles: [Role.OWNER] }
            },
            {
                path: 'services',
                component: Services,
                data: { roles: [Role.OWNER] }
            },
            {
                path: 'reports',
                component: EmptyWorkspace,
                data: { roles: [Role.OWNER] }
            },
            {
                path: 'employees',
                component: Employees,
                data: { roles: [Role.OWNER] }
            },
            {
                path: 'schedule',
                component: WorkSchedule,
                data: { roles: [Role.OWNER] }
            },
            {
                path: 'discounts',
                component: Discounts,
                data: { roles: [Role.OWNER] }
            },

        ]
    }
];
