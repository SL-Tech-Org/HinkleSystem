import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageService, withFrenchFallback } from '../lib/i18n/language.service';

describe('LanguageService', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        localStorage.removeItem('hinkle.language');
    });

    it('uses French for an unsupported preference', () => {
        localStorage.setItem('hinkle.language', 'es');
        expect(TestBed.inject(LanguageService).text().home).toBe('Accueil');
        expect(document.documentElement.lang).toBe('fr');
    });

    it('uses French for missing English keys', () => {
        const messages = withFrenchFallback({ home: 'Home' });
        expect(messages.home).toBe('Home');
        expect(messages.signIn).toBe('Connexion');
    });

    it('still switches languages when storage is blocked', () => {
        const blocked = () => { throw new Error('Storage disabled'); };
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
        const service = TestBed.inject(LanguageService);
        expect(service.locale()).toBe('fr-CA');
        service.setLanguage('en');
        expect(service.locale()).toBe('en-CA');
        expect(service.text().home).toBe('Home');
        expect(document.documentElement.lang).toBe('en');
    });
});
