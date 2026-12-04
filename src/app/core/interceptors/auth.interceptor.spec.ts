import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { AUTH_API, AuthApi } from '../api/api-tokens';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let logoutSpy: ReturnType<typeof vi.fn>;
  let navigateSpy: ReturnType<typeof vi.fn>;
  let snackBarOpenSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    logoutSpy = vi.fn();
    navigateSpy = vi.fn().mockResolvedValue(true);
    snackBarOpenSpy = vi.fn();

    const mockAuth: Partial<AuthApi> = {
      token: signal('test-jwt-token'),
      logout: logoutSpy as () => void,
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AUTH_API, useValue: mockAuth },
        { provide: Router, useValue: { navigate: navigateSpy } },
        { provide: MatSnackBar, useValue: { open: snackBarOpenSpy } },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds Bearer token to backend API calls and omits it for external URLs', () => {
    http.get(`${environment.apiBaseUrl}/api/expedition/current`).subscribe();
    const apiReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/expedition/current`);
    expect(apiReq.request.headers.get('Authorization')).toBe('Bearer test-jwt-token');
    apiReq.flush({});

    http.get('https://api.open-meteo.com/v1/forecast').subscribe();
    const extReq = httpMock.expectOne('https://api.open-meteo.com/v1/forecast');
    expect(extReq.request.headers.has('Authorization')).toBe(false);
    extReq.flush({});
  });

  it('logs out and redirects to /login on 401', () => {
    http.get(`${environment.apiBaseUrl}/api/resources`).subscribe({ error: () => {} });
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/resources`);
    req.flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).toHaveBeenCalledTimes(1);
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('does not log out on 401 from /api/auth/login or /api/auth/register', () => {
    http.post(`${environment.apiBaseUrl}/api/auth/login`, {}).subscribe({ error: () => {} });
    httpMock
      .expectOne(`${environment.apiBaseUrl}/api/auth/login`)
      .flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    http.post(`${environment.apiBaseUrl}/api/auth/register`, {}).subscribe({ error: () => {} });
    httpMock
      .expectOne(`${environment.apiBaseUrl}/api/auth/register`)
      .flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    expect(logoutSpy).not.toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
  });

  it('shows insufficient rights message on 403 without logging out', () => {
    http.post(`${environment.apiBaseUrl}/api/health/measurements`, {}).subscribe({ error: () => {} });
    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/health/measurements`);
    req.flush({ title: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });

    expect(logoutSpy).not.toHaveBeenCalled();
    expect(snackBarOpenSpy).toHaveBeenCalledWith(
      'Droits insuffisants pour effectuer cette action.',
      'Fermer',
      expect.any(Object)
    );
  });
});
