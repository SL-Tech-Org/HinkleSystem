import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicFooter, PublicNavbar } from 'shared';
import { ServiceCatalog } from '../services/service-catalog';

@Component({
    selector: 'app-home',
    standalone: true,
    imports: [PublicNavbar, PublicFooter, RouterLink, ServiceCatalog],
    templateUrl: './home.html',
    styleUrl: './home.css'
})
export class Home {}