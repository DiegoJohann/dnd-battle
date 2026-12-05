import { Component, afterNextRender, Injector } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LanguageService } from './core/i18n/language.service';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { inject } from '@vercel/analytics';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet],
    templateUrl: './app.html',
    styleUrl: './app.scss',
})
export class App {
    constructor(languageService: LanguageService, injector: Injector) {
        languageService.initialize();

        // Initialize Vercel Speed Insights and Web Analytics
        afterNextRender(
            () => {
                injectSpeedInsights();
                inject();
            },
            { injector },
        );
    }
}
