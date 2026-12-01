import { Routes } from '@angular/router';
import { Login } from 'shared';
import { Home } from './pages/home/home';

export const routes: Routes = [
    {
        path: '',
        component: Home,
    },
    {
        path: 'login',
        component: Login
    }
];