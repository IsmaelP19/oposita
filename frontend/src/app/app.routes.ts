import type { Routes } from '@angular/router';
import { administrator, signedIn } from './core/guards';

export const routes: Routes = [
  {
    path: 'entrar',
    title: 'Entrar',
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'sin-conexion',
    title: 'Sin conexión',
    loadComponent: () => import('./features/auth/offline.page').then((m) => m.OfflinePage),
  },
  // Tests use the whole screen, without the navigation.
  {
    path: 'test/:id',
    title: 'Test',
    canActivate: [signedIn],
    loadComponent: () => import('./features/session/session.page').then((m) => m.SessionPage),
  },
  {
    path: 'tarjetas/estudiar',
    title: 'Tarjetas',
    canActivate: [signedIn],
    loadComponent: () => import('./features/cards/deck.page').then((m) => m.DeckPage),
  },
  {
    path: '',
    canActivate: [signedIn],
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'Inicio',
        loadComponent: () =>
          import('./features/dashboard/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'practicar',
        title: 'Practicar',
        loadComponent: () =>
          import('./features/practice/practice.page').then((m) => m.PracticePage),
      },
      {
        path: 'simulacro',
        title: 'Simulacro',
        loadComponent: () => import('./features/exam/exam.page').then((m) => m.ExamPage),
      },
      {
        path: 'repaso',
        title: 'Repaso',
        loadComponent: () => import('./features/review/review.page').then((m) => m.ReviewPage),
      },
      {
        path: 'tarjetas',
        title: 'Tarjetas',
        loadComponent: () => import('./features/cards/cards.page').then((m) => m.CardsPage),
      },
      {
        path: 'tarjetas/todas',
        title: 'Todas las tarjetas',
        loadComponent: () => import('./features/cards/all-cards.page').then((m) => m.AllCardsPage),
      },
      {
        path: 'progreso',
        title: 'Progreso',
        loadComponent: () => import('./features/stats/stats.page').then((m) => m.StatsPage),
      },
      {
        path: 'temas',
        title: 'Temas',
        loadComponent: () => import('./features/topic/topics.page').then((m) => m.TopicsPage),
      },
      {
        path: 'temas/:id',
        title: 'Tema',
        loadComponent: () => import('./features/topic/topic.page').then((m) => m.TopicPage),
      },
      {
        path: 'documentos/:id',
        title: 'Lectura',
        loadComponent: () => import('./features/topic/reading.page').then((m) => m.ReadingPage),
      },
      {
        path: 'guia',
        title: 'Guía rápida',
        loadComponent: () => import('./features/guide/guide.page').then((m) => m.GuidePage),
      },
      {
        path: 'ajustes',
        title: 'Ajustes',
        loadComponent: () =>
          import('./features/settings/settings.page').then((m) => m.SettingsPage),
      },
      {
        path: 'test/:id/resultado',
        title: 'Resultado',
        loadComponent: () => import('./features/session/result.page').then((m) => m.ResultPage),
      },
      {
        path: 'admin',
        title: 'Administración',
        canActivate: [administrator],
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.adminRoutes),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
