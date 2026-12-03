import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, it, expect, beforeEach } from 'vitest';
import { App } from '../app/app';

describe('App', () => {

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [App],
            providers: [provideRouter([])]
        }).compileComponents();
    });

    it('should create the app', () => {
        const fixture = TestBed.createComponent(App);
        expect(fixture.componentInstance).toBeTruthy();
    });

    it('should contain a router outlet', () => {
        const fixture = TestBed.createComponent(App);
        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelector('router-outlet')
        ).not.toBeNull();
    });
        it('should display the navbar', () => {
        const fixture = TestBed.createComponent(App);
        fixture.detectChanges();

        expect(
            fixture.nativeElement.querySelector('app-navbar')
        ).not.toBeNull();
    });
});