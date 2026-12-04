import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let snackBarOpenSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    snackBarOpenSpy = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: MatSnackBar, useValue: { open: snackBarOpenSpy } },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('displays ProblemDetail title and detail on 409 Conflict', () => {
    http.post(`${environment.apiBaseUrl}/api/outings/123/start`, {}).subscribe({ error: () => {} });
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/outings/123/start`);
    req.flush(
      {
        title: "Conflit d'état métier",
        status: 409,
        detail: 'Impossible de démarrer la sortie : conditions bloquantes actives',
      },
      { status: 409, statusText: 'Conflict' }
    );

    expect(snackBarOpenSpy).toHaveBeenCalledWith(
      "Conflit d'état métier : Impossible de démarrer la sortie : conditions bloquantes actives",
      'Fermer',
      expect.any(Object)
    );
  });

  it('displays validation detail on 400 Bad Request', () => {
    http.post(`${environment.apiBaseUrl}/api/tasks`, {}).subscribe({ error: () => {} });
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/tasks`);
    req.flush(
      {
        title: 'Validation échouée',
        status: 400,
        detail: 'title: size must be between 3 and 2147483647',
      },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(snackBarOpenSpy).toHaveBeenCalledWith(
      'Validation échouée : title: size must be between 3 and 2147483647',
      'Fermer',
      expect.any(Object)
    );
  });
});
