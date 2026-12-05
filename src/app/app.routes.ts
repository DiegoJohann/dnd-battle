import { Routes } from '@angular/router';

export const routes: Routes = [
    {
        path: 'battle',
        loadComponent: () => import('./components/battle/battle').then((m) => m.Battle),
    },
    {
        path: '',
        loadComponent: () =>
            import('./components/landing-page/landing-page').then((m) => m.LandingPage),
    },
];
