import { Component } from '@angular/core';
import { PublicFooter, PublicNavbar } from 'shared';

@Component({
    selector: 'app-home',
    imports: [PublicNavbar, PublicFooter],
    templateUrl: './home.html',
    styleUrl: './home.css'
})
export class Home {}
