import { Component, computed, inject } from '@angular/core';
import { AuthorizationService, LanguageService, Role } from 'shared';

@Component({
    selector: 'app-dashboard',
    template: '<h1>{{ greeting() }}</h1>',
    styles: ['h1 { margin: 0; color: #002147; font-size: 28px; line-height: 1.3; }']
})
export class Dashboard {
    private readonly i18n = inject(LanguageService);
    private readonly authorization = inject(AuthorizationService);

    readonly greeting = computed(() => {
        const text = this.i18n.text();

        return this.authorization.user()?.role === Role.OWNER
            ? text.welcomeOwner
            : text.welcomeBack;
    });
}
