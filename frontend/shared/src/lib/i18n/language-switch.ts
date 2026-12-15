import { Component, inject } from '@angular/core';
import { LanguageService } from './language.service';

@Component({
    selector: 'lib-language-switch',
    template: `
        <div class="language-picker" role="group" [attr.aria-label]="language() === 'fr' ? 'Langue' : 'Language'">
            <button type="button" class="language-selector" lang="fr" aria-label="Français"
                    [attr.aria-pressed]="language() === 'fr'" (click)="i18n.setLanguage('fr')">FR</button>
            <button type="button" class="language-selector" lang="en" aria-label="English"
                    [attr.aria-pressed]="language() === 'en'" (click)="i18n.setLanguage('en')">EN</button>
        </div>
    `,
    styles: `
        :host { display: inline-flex; margin-inline-start: auto; }
        .language-picker {
            display: inline-flex;
            padding: 2px;
            border: 1px solid var(--border, #d8e0e9);
            border-radius: 8px;
            background: #f5f8fc;
        }
        button {
            inline-size: 44px;
            padding-inline: 0;
            min-height: 44px;
            border: 0;
            border-radius: 5px;
            background: transparent;
            color: var(--navy, #002147);
            font: 700 13px Arial, sans-serif;
            cursor: pointer;
        }
        button:hover { background: #e4edf7; }
        button[aria-pressed='true'] {
            background: var(--navy, #002147);
            color: white;
        }
        button:focus-visible { outline: 2px solid #4386c9; outline-offset: 2px; }
    `
})
export class LanguageSwitch {
    protected readonly i18n = inject(LanguageService);
    protected readonly language = this.i18n.language;
}
