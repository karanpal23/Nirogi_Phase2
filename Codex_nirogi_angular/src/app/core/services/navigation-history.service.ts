import { inject, Injectable, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Location } from '@angular/common';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Injectable({ providedIn: 'root' })
export class NavigationHistoryService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly stack = signal<string[]>([]);

  readonly canGoBack = signal(false);

  constructor() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => {
        this.stack.update((h) => [...h, e.urlAfterRedirects]);
        this.canGoBack.set(this.stack().length > 1);
      });
  }

  back(): void {
    const h = this.stack();
    if (h.length <= 1) {
      return;
    }
    this.stack.update((prev) => prev.slice(0, -1));
    this.canGoBack.set(this.stack().length > 1);
    this.location.back();
  }
}
