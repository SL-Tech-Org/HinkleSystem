import { LanguageService } from '../../i18n/language.service';
import { Component, inject, computed } from '@angular/core';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';

@Component({
    selector: 'lib-public-footer',
    imports: [RouterLink],
    templateUrl: './public-footer.html',
    styleUrl: './public-footer.css'
})
export class PublicFooter {
    readonly text = inject(LanguageService).text;

    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);

    readonly publicHomeUrl =
        this.route.snapshot.data['publicHomeUrl'] as string | undefined;

    readonly currentYear = new Date().getFullYear();

    readonly navigation = computed(() => [
        { label: this.text().home, path: '/' },
        { label: this.text().services, path: '/services' },
        { label: this.text().about, path: '/about' },
        { label: this.text().contact, path: '/contact' }
    ]);

    hasRoute(path: string): boolean {
        return this.router.config.some(
            route => route.path === path.replace(/^\//, '')
        );
    }
}
