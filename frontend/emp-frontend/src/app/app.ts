import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HealthStatus } from 'shared';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HealthStatus],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}