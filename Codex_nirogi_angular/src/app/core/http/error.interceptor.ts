import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

/** Endpoints under /public/ are for visitors who are not signed in, so a 401/403 there must not redirect. */
const isPublicRequest = (url: string): boolean => /\/public\//.test(url);

export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);

  return next(request).pipe(
    catchError((error: HttpErrorResponse) => {
      if ((error.status === 401 || error.status === 403) && !isPublicRequest(request.url)) {
        router.navigateByUrl('/login', { replaceUrl: true });
      }

      return throwError(() => error);
    }),
  );
};
