import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AUTH_API } from '../api/api-tokens';

/**
 * Intercepteur HTTP prêt pour le futur backend Spring Boot (JWT).
 * N'injecte pas l'en-tête Authorization sur les appels externes (ex. Open-Meteo).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AUTH_API);
  const router = inject(Router);

  const isExternal = req.url.startsWith('https://api.open-meteo.com');
  const token = auth.token();

  const cloned =
    !isExternal && token
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(cloned).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 401 && !isExternal) {
        auth.logout();
        void router.navigate(['/login']);
      }
      return throwError(() => err);
    })
  );
};
