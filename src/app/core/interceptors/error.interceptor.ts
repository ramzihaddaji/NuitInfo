import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface ProblemDetailPayload {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  timestamp?: string;
  errors?: Record<string, string>;
}

function isBackendRequest(url: string): boolean {
  if (url.startsWith('/api')) return true;
  return Boolean(environment.apiBaseUrl && url.startsWith(environment.apiBaseUrl));
}

export function extractFieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof HttpErrorResponse)) return {};
  const body = err.error as ProblemDetailPayload | null | undefined;
  if (!body || typeof body !== 'object') return {};

  const result: Record<string, string> = {};
  if (body.errors && typeof body.errors === 'object') {
    for (const [k, v] of Object.entries(body.errors)) {
      result[k] = v;
    }
  }
  if (err.status === 400 && body.detail) {
    for (const part of body.detail.split(';')) {
      const idx = part.indexOf(':');
      if (idx > 0) {
        const field = part.slice(0, idx).trim();
        const msg = part.slice(idx + 1).trim();
        if (field && msg && !result[field]) {
          result[field] = msg;
        }
      }
    }
  }
  return result;
}

export function formatProblemDetailMessage(err: HttpErrorResponse): string {
  const body = err.error as ProblemDetailPayload | null | undefined;
  if (body && typeof body === 'object') {
    const title = body.title ?? `Erreur ${err.status}`;
    const detail = body.detail;
    if (body.errors && typeof body.errors === 'object') {
      const fields = Object.entries(body.errors)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' ; ');
      return `${title} — ${fields}`;
    }
    return detail ? `${title} : ${detail}` : title;
  }
  if (err.status === 0) {
    return 'Serveur inaccessible (mode hors ligne ou réseau indisponible).';
  }
  return err.message || `Erreur HTTP ${err.status}`;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const snackBar = inject(MatSnackBar);

  return next(req).pipe(
    catchError((err: unknown) => {
      const isInlineAuthFormError =
        req.url.endsWith('/api/auth/register') &&
        err instanceof HttpErrorResponse &&
        (err.status === 400 || err.status === 409);

      if (
        err instanceof HttpErrorResponse &&
        isBackendRequest(req.url) &&
        !isInlineAuthFormError &&
        err.status !== 401 &&
        err.status !== 403
      ) {
        const message = formatProblemDetailMessage(err);
        snackBar.open(message, 'Fermer', { duration: 5000 });
      }
      return throwError(() => err);
    })
  );
};
