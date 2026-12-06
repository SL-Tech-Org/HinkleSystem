import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Navbar } from '../../components/navbar/navbar';

@Component({
    selector: 'app-home',
    imports: [Navbar, RouterLink],
    templateUrl: './home.html',
    styleUrl: './home.css'
})
export class Home {
}
import { PublicFooter, PublicNavbar } from 'shared';

@Component({
    selector: 'app-home',
    imports: [PublicNavbar, PublicFooter],
    templateUrl: './home.html',
    styleUrl: './home.css'
})
export class Home {}
