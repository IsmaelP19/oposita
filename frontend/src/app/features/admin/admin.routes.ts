import type { Routes } from '@angular/router';
import { OppositionStore } from './opposition.store';

export const adminRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./oppositions.page').then((m) => m.OppositionsPage),
  },
  {
    path: 'oposiciones/nueva',
    title: 'Nueva oposición',
    loadComponent: () => import('./new-opposition.page').then((m) => m.NewOppositionPage),
  },
  {
    path: 'oposiciones/:id',
    providers: [OppositionStore],
    loadComponent: () => import('./opposition.layout').then((m) => m.OppositionLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'preguntas' },
      {
        path: 'preguntas',
        title: 'Preguntas',
        loadComponent: () => import('./questions.page').then((m) => m.QuestionsPage),
      },
      {
        path: 'preguntas/nueva',
        title: 'Nueva pregunta',
        loadComponent: () => import('./question-form.page').then((m) => m.QuestionFormPage),
      },
      {
        path: 'preguntas/:questionId',
        title: 'Editar pregunta',
        loadComponent: () => import('./question-form.page').then((m) => m.QuestionFormPage),
      },
      {
        path: 'importar',
        title: 'Importar preguntas',
        loadComponent: () => import('./import.page').then((m) => m.ImportPage),
      },
      {
        path: 'tarjetas',
        title: 'Tarjetas',
        loadComponent: () => import('./cards.page').then((m) => m.AdminCardsPage),
      },
      {
        path: 'temas',
        title: 'Temas',
        loadComponent: () => import('./topics.page').then((m) => m.TopicsPage),
      },
      {
        path: 'temas/:topicId',
        title: 'Material del tema',
        loadComponent: () => import('./material.page').then((m) => m.MaterialPage),
      },
      {
        path: 'temas/:topicId/textos/:documentId',
        title: 'Texto del tema',
        loadComponent: () => import('./document.page').then((m) => m.DocumentPage),
      },
      {
        path: 'cobertura',
        title: 'Cobertura del temario',
        loadComponent: () => import('./coverage.page').then((m) => m.CoveragePage),
      },
      {
        path: 'simulacros',
        title: 'Simulacros',
        loadComponent: () => import('./exams.page').then((m) => m.ExamsPage),
      },
      {
        path: 'datos',
        title: 'Datos de la oposición',
        loadComponent: () => import('./opposition-data.page').then((m) => m.OppositionDataPage),
      },
    ],
  },
];
