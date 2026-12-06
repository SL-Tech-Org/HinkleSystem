import { Component, inject } from '@angular/core';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';

@Component({
    selector: 'lib-public-footer',
    imports: [RouterLink],
    templateUrl: './public-footer.html',
    styleUrl: './public-footer.css'
})
export class PublicFooter {

    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);

    readonly publicHomeUrl =
        this.route.snapshot.data['publicHomeUrl'] as string | undefined;

    readonly currentYear = new Date().getFullYear();

    readonly navigation = [
        { label: 'Home', path: '/' },
        { label: 'Services', path: '/services' },
        { label: 'About', path: '/about' },
        { label: 'Contact', path: '/contact' }
    ];

    hasRoute(path: string): boolean {
        return this.router.config.some(
            route => route.path === path.replace(/^\//, '')
        );
    }
}
