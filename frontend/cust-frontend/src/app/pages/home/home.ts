import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PublicFooter, PublicNavbar } from 'shared';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [PublicNavbar, PublicFooter, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {}