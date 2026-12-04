import { Routes } from '@angular/router';
import { Login } from 'shared';
import { Home } from './pages/home/home';
import { Registration } from './pages/registration/registration';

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
        path: 'registration',
        component: Registration
    }
];