import { Routes } from '@angular/router';
import { Login } from 'shared';
import { Home } from './pages/home/home';
import { OfferedServices } from './offered-services';

export const routes: Routes = [
    {
        path: '',
        component: Home,
    },
    {
        path: 'services',
        component: OfferedServices,
    },
    {
        path: 'login',
        component: Login
    }
];