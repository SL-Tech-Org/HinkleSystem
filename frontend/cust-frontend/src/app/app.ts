import { Component, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { LanguageService } from 'shared';
import { RouterOutlet } from '@angular/router';



@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  constructor() {
    const title = inject(Title);
    const language = inject(LanguageService);
    effect(() => title.setTitle(language.text().customerTitle));
  }
}
