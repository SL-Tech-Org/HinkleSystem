import { Component, inject } from '@angular/core';

import { LanguageService } from 'shared';

@Component({
    selector: 'app-dashboard',
    template: '<h1>{{ text().welcomeBack }}</h1>',
    styles: ['h1 { margin: 0; color: #002147; font-size: 28px; line-height: 1.3; }']
})
export class Dashboard {
    readonly text = inject(LanguageService).text;
}
