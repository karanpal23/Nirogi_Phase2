import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';

import { AuthService } from './auth.service';

/**
 * ADMIN accounts only get the dashboard. Any other page sends them back to /dashboard.
 * Other roles are not affected. This reads the in-memory session, so it needs no network call.
 */
export const adminDashboardOnlyGuard: CanActivateChildFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (auth.currentUser()?.role !== 'ADMIN') {
    return true;
  }

  const path = state.url.split(/[?#]/)[0];
  return path === '/dashboard' || router.parseUrl('/dashboard');
};
