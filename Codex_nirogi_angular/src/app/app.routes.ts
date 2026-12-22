import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { adminDashboardOnlyGuard } from './core/auth/admin-only.guard';
import { roleChildGuard, roleGuard } from './core/auth/role.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'NIROGI Haryana | Free health check-up for families and senior citizens',
    loadComponent: () => import('./features/public/home.page').then((m) => m.HomePage),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    canActivateChild: [roleChildGuard, adminDashboardOnlyGuard],
    loadComponent: () => import('./features/layout/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard-router.component').then((m) => m.DashboardRouterComponent),
        data: { roles: ['SUPERADMIN', 'ADMIN', 'DOCTOR', 'NODAL_OFFICER'] },
      },
      {
        path: 'beneficiaries',
        loadComponent: () =>
          import('./features/beneficiary/beneficiary-search.page').then((m) => m.BeneficiarySearchPage),
        data: { roles: ['SUPERADMIN', 'DOCTOR', 'NODAL_OFFICER'] },
      },
      {
        path: 'screening/new',
        canActivate: [roleGuard],
        loadComponent: () =>
          import('./features/screening/screening-workflow.page').then((m) => m.ScreeningWorkflowPage),
        data: { roles: ['SUPERADMIN', 'DOCTOR', 'NODAL_OFFICER'] },
      },
      {
        path: 'screening-data',
        canActivate: [roleGuard],
        loadComponent: () =>
          import('./features/screening-data/screening-data-editor.page').then(
            (m) => m.ScreeningDataEditorPage,
          ),
        data: { roles: ['SUPERADMIN'] },
      },
      {
        path: 'lab',
        loadComponent: () => import('./features/lab-workflow/lab-workflow.page').then((m) => m.LabWorkflowPage),
        data: { roles: ['SUPERADMIN', 'DOCTOR', 'NODAL_OFFICER'] },
      },
      {
        path: 'reports',
        loadComponent: () => import('./features/reports/reports.page').then((m) => m.ReportsPage),
        data: { roles: ['SUPERADMIN', 'DOCTOR', 'NODAL_OFFICER'] },
      },
      {
        path: 'users',
        canActivate: [roleGuard],
        loadComponent: () => import('./features/users/users.page').then((m) => m.UsersPage),
        data: { roles: ['SUPERADMIN'] },
      },
      {
        path: 'facilities',
        canActivate: [roleGuard],
        loadComponent: () => import('./features/facilities/facilities.page').then((m) => m.FacilitiesPage),
        data: { roles: ['SUPERADMIN', 'NODAL_OFFICER'] },
      },
      {
        path: 'master-data',
        canActivate: [roleGuard],
        loadComponent: () => import('./features/master-data/master-data.page').then((m) => m.MasterDataPage),
        data: { roles: ['SUPERADMIN', 'NODAL_OFFICER'] },
      },
      {
        path: 'success-stories',
        canActivate: [roleGuard],
        loadComponent: () =>
          import('./features/success-stories/success-stories.page').then((m) => m.SuccessStoriesPage),
        data: { roles: ['SUPERADMIN', 'NODAL_OFFICER'] },
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', redirectTo: '' },
];
