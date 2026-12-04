import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { HttpAuthService } from './http-auth.service';

describe('HttpAuthService', () => {
  let service: HttpAuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), HttpAuthService],
    });
    service = TestBed.inject(HttpAuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('stores JWT token and user profile on login', async () => {
    const loginPromise = service.login('explorer@namib.org', 'demo');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'explorer@namib.org', password: 'demo' });

    req.flush({
      token: 'jwt-token-123',
      user: {
        id: 'u-1',
        name: 'Alex Mercer',
        email: 'explorer@namib.org',
        role: 'EXPLORER',
        initials: 'AM',
        simulated: true,
      },
    });

    const user = await loginPromise;
    expect(user.role).toBe('EXPLORER');
    expect(service.token()).toBe('jwt-token-123');
    expect(service.isAuthenticated()).toBe(true);
    expect(sessionStorage.getItem('explorer_auth_token')).toBe('jwt-token-123');
  });

  it('clears token and sessionStorage on logout', async () => {
    const loginPromise = service.login('explorer@namib.org', 'demo');
    httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/login`).flush({
      token: 'jwt-token-123',
      user: {
        id: 'u-1',
        name: 'Alex Mercer',
        email: 'explorer@namib.org',
        role: 'EXPLORER',
        initials: 'AM',
        simulated: true,
      },
    });
    await loginPromise;

    service.logout();
    const logoutReq = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/logout`);
    expect(logoutReq.request.method).toBe('POST');
    logoutReq.flush(null);

    expect(service.token()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem('explorer_auth_token')).toBeNull();
  });

  it('registers a new explorer and persists JWT token and profile', async () => {
    const registerPromise = service.register('new@namib.org', 'password123', 'Nadia');

    const req = httpMock.expectOne(`${environment.apiBaseUrl}/api/auth/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      email: 'new@namib.org',
      password: 'password123',
      displayName: 'Nadia',
    });

    req.flush({
      token: 'jwt-signup-token',
      user: {
        id: 'u-99',
        name: 'Nadia',
        email: 'new@namib.org',
        role: 'EXPLORER',
        initials: 'NA',
        simulated: false,
      },
    });

    const user = await registerPromise;
    expect(user.role).toBe('EXPLORER');
    expect(user.name).toBe('Nadia');
    expect(service.token()).toBe('jwt-signup-token');
    expect(service.currentUser()?.email).toBe('new@namib.org');
    expect(service.isAuthenticated()).toBe(true);
    expect(sessionStorage.getItem('explorer_auth_token')).toBe('jwt-signup-token');
  });
});
