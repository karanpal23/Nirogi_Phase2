import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { AuthService } from '../../core/auth/auth.service';
import { AdminDashboardPage } from './admin-dashboard.page';
import { DashboardPage } from './dashboard.page';

@Component({
  selector: 'app-dashboard-router',
  standalone: true,
  imports: [AdminDashboardPage, DashboardPage],
  template: `
    @if (isAdmin()) {
      <app-admin-dashboard />
    } @else {
      <app-dashboard-page />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardRouterComponent {
  private readonly auth = inject(AuthService);

  readonly isAdmin = computed(() => {
    const role = this.auth.currentUser()?.role;
    return role === 'SUPERADMIN' || role === 'ADMIN' || role === 'NODAL_OFFICER';
  });
}
