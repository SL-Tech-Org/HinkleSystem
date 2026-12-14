import { catalogEnglish } from './catalog-en';
import { catalogFrench } from './catalog-fr';
import { interfaceFrench } from './interface-fr';
import { DOCUMENT, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { fr } from './fr';
import { en } from './en';

export type Language = 'fr' | 'en';
export type MessageKey = Exclude<keyof typeof fr, 'schedule'>;
const preferenceKey = 'hinkle.language';

export function withFrenchFallback(translations: Partial<typeof fr>): typeof fr {
    return { ...fr, ...translations };
}

@Injectable({ providedIn: 'root' })
export class LanguageService {
    private readonly document = inject(DOCUMENT);
    private readonly selected = signal<Language>(this.readPreference());
    readonly language = this.selected.asReadonly();
    readonly text = computed(() => this.language() === 'en' ? en : fr);
    readonly locale = computed(() => this.language() === 'en' ? 'en-CA' : 'fr-CA');

    serviceText(service: {
        english?: { name?: string; summary?: string; description?: string; inclusions?: string[] } | null;
        name: string; summary?: string; description?: string; inclusions?: string[];
    }, field: 'name' | 'summary' | 'description'): string {
        if (this.language() === 'en') return service.english?.[field]?.trim() || this.englishCatalogText(service[field] ?? '');
        return this.frenchCatalogText(service[field] ?? '');
    }

    serviceInclusion(service: { english?: { inclusions?: string[] } | null }, value: string, index: number): string {
        return this.language() === 'en' ? service.english?.inclusions?.[index]?.trim() || this.englishCatalogText(value) : this.frenchCatalogText(value);
    }

    translate(value: string | null | undefined): string {
        if (!value || this.language() === 'en') return value ?? '';
        if (Object.hasOwn(interfaceFrench, value)) return interfaceFrench[value];
        return value;
    }

    private englishCatalogText(value: string): string {
        return Object.hasOwn(catalogEnglish, value) ? catalogEnglish[value] : value;
    }

    frenchCatalogText(value: string): string {
        return Object.hasOwn(catalogFrench, value) ? catalogFrench[value] : value;
    }

    translateValidation(message: string, fallback: string): string {
        if (this.language() === 'en' || Object.hasOwn(interfaceFrench, message)) {
            return this.translate(message);
        }
        return this.translate(fallback);
    }

    constructor() {
        this.document.documentElement.lang = this.language();
    }

    // Keep the key so a visible server error changes with the rest of the page.
    message(key: Signal<MessageKey | null>): Signal<string> {
        return computed(() => {
            const current = key();
            return current ? this.text()[current] : '';
        });
    }

    setLanguage(language: Language): void {
        this.selected.set(language);
        this.document.documentElement.lang = language;
        try {
            this.document.defaultView?.localStorage.setItem(preferenceKey, language);
        } catch {
            // Keep the in-memory selection when browser storage is blocked.
        }
    }

    private readPreference(): Language {
        try {
            return this.document.defaultView?.localStorage.getItem(preferenceKey) === 'en' ? 'en' : 'fr';
        } catch {
            return 'fr';
        }
    }
}
