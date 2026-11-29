import { Component, signal } from '@angular/core';
import { RouterOutlet, RouterLink } from '@angular/router';
import { HealthStatus } from 'shared';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HealthStatus, RouterLink],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('custFrontend');
}
