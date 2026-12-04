import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AUTH_API } from '../api/api-tokens';

function isApiRequest(url: string): boolean {
  if (url.startsWith('/api')) {
    return true;
  }
  if (environment.apiBaseUrl && url.startsWith(environment.apiBaseUrl)) {
    return true;
  }
  return false;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AUTH_API);
  const router = inject(Router);
  const snackBar = inject(MatSnackBar);

  const targetsBackend = isApiRequest(req.url);
  const token = auth.token();

  const cloned =
    targetsBackend && token
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(cloned).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && targetsBackend) {
        if (
          err.status === 401 &&
          !req.url.endsWith('/api/auth/login') &&
          !req.url.endsWith('/api/auth/register')
        ) {
          auth.logout();
          void router.navigate(['/login']);
        } else if (err.status === 403) {
          snackBar.open('Droits insuffisants pour effectuer cette action.', 'Fermer', {
            duration: 4000,
          });
        }
      }
      return throwError(() => err);
    })
  );
};
