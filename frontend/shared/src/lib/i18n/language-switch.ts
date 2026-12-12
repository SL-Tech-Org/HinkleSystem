import { Component, inject } from '@angular/core';
import { LanguageService } from './language.service';

@Component({
    selector: 'lib-language-switch',
    template: `
        <button type="button" class="language-selector"
                [attr.lang]="language() === 'fr' ? 'en' : 'fr'"
                [attr.aria-label]="language() === 'fr' ? 'Switch to English' : 'Passer au français'"
                (click)="i18n.setLanguage(language() === 'fr' ? 'en' : 'fr')">
            {{ language() === 'fr' ? 'EN' : 'FR' }}
        </button>
    `,
    styles: `
        :host { margin-inline-start: auto; }
        button {
            min-width: 44px;
            min-height: 44px;
            border: 1px solid var(--border);
            background: white;
            color: var(--navy);
            border-radius: 6px;
            font: 600 14px Arial, sans-serif;
            cursor: pointer;
        }
        button:hover { background: #edf2f8; }
        button:focus-visible { outline: 2px solid var(--navy); outline-offset: 3px; }
    `
})
export class LanguageSwitch {
    protected readonly i18n = inject(LanguageService);
    protected readonly language = this.i18n.language;
}
