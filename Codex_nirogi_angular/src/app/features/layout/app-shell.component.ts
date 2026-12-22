import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { NAV_ITEMS } from '../../core/navigation/nav-items';
import { NavigationHistoryService } from '../../core/services/navigation-history.service';
import { NotificationService } from '../../core/services/notification.service';
import { categoryFromDateOfBirth } from '../../core/utils/screening-category';

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/beneficiaries': 'Search PPP',
  '/screening/new': 'New Screening',
  '/screening-data': 'Edit Screening',
  '/lab': 'Lab Result Entry',
  '/reports': 'Reports',
  '/users': 'Users',
  '/facilities': 'Facilities',
  '/master-data': 'Master Data',
  '/success-stories': 'Success Stories',
};

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent {
  readonly auth = inject(AuthService);
  readonly notifications = inject(NotificationService);
  readonly nav = inject(NavigationHistoryService);
  private readonly router = inject(Router);

  readonly sidebarCollapsed = signal(false);

  /** ADMIN accounts see the dashboard only: no sidebar, no notifications, just their name and logout. */
  readonly adminOnly = computed(() => this.auth.currentUser()?.role === 'ADMIN');
  toggleSidebar(): void { this.sidebarCollapsed.update((v) => !v); }

  readonly navItems = computed(() => NAV_ITEMS.filter((item) => this.auth.hasAnyRole(item.roles)));

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly pageTitle = computed(() => {
    const url = this.currentUrl();
    const [path, queryString] = url.split('?');

    if (path === '/screening/new') {
      const params = new URLSearchParams(queryString ?? '');
      const dob = params.get('dateOfBirth');
      const catParam = params.get('category');
      let cat = 'CAT1';
      if (dob) {
        cat = categoryFromDateOfBirth(dob);
      } else if (catParam) {
        cat = catParam;
      }
      const catNum = cat.replace('CAT', '');
      return `New Screening · Category ${catNum}`;
    }

    return ROUTE_TITLES[path] ?? '';
  });

  constructor() {
    if (!this.adminOnly()) {
      this.notifications.connect();
    }
  }
}
