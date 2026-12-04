import { Routes } from '@angular/router';
import { environment } from '../environments/environment';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { ShellComponent } from './core/layout/shell/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Connexion — Explorer Assistant',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'signup',
    title: 'Inscription — Explorer Assistant',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/signup/signup.page').then((m) => m.SignupPage),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Cockpit — Explorer Assistant',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'map',
        title: 'Carte — Explorer Assistant',
        loadComponent: () => import('./features/map/map.page').then((m) => m.MapPage),
      },
      {
        path: 'weather',
        title: 'Météo — Explorer Assistant',
        loadComponent: () => import('./features/weather/weather.page').then((m) => m.WeatherPage),
      },
      {
        path: 'health',
        title: 'Santé — Explorer Assistant',
        loadComponent: () => import('./features/health/health.page').then((m) => m.HealthPage),
      },
      {
        path: 'vigilance',
        title: 'Vigilance — Explorer Assistant',
        loadComponent: () =>
          import('./features/vigilance/vigilance.page').then((m) => m.VigilancePage),
      },
      {
        path: 'alerts',
        title: 'Alertes & SOS — Explorer Assistant',
        loadComponent: () => import('./features/alerts/alerts.page').then((m) => m.AlertsPage),
      },
      {
        path: 'resources',
        title: 'Ressources — Explorer Assistant',
        loadComponent: () =>
          import('./features/resources/resources.page').then((m) => m.ResourcesPage),
      },
      {
        path: 'outings',
        title: 'Sorties & Checklist — Explorer Assistant',
        loadComponent: () => import('./features/outings/outings.page').then((m) => m.OutingsPage),
      },
      {
        path: 'checklist',
        redirectTo: 'outings',
      },
      {
        path: 'robots',
        title: 'Robots — Explorer Assistant',
        loadComponent: () => import('./features/robots/robots.page').then((m) => m.RobotsPage),
      },
      {
        path: 'remote',
        title: 'QG Star Command — Explorer Assistant',
        canActivate: [roleGuard(['REMOTE_OPERATOR', 'ADMIN'])],
        loadComponent: () => import('./features/remote/remote.page').then((m) => m.RemotePage),
      },
      {
        path: 'demo',
        title: 'Scénarios Démo — Explorer Assistant',
        canActivate: [() => environment.demoTools, roleGuard(['ADMIN'])],
        loadComponent: () => import('./features/demo/demo.page').then((m) => m.DemoPage),
      },
      {
        path: 'settings',
        title: 'Réglages — Explorer Assistant',
        loadComponent: () =>
          import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: '404',
        title: 'Page introuvable — Explorer Assistant',
        loadComponent: () =>
          import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
      },
      {
        path: '**',
        redirectTo: '404',
      },
    ],
  },
];
