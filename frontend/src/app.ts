import { Component } from '@angular/core';
import { HealthStatus, LanguageSwitch } from 'shared';

@Component({
  selector: 'app-root',
  imports: [HealthStatus, LanguageSwitch],
  template: '<main><h1>Hinkle</h1><lib-language-switch /><lib-health-status /></main>',
})
export class App {}
